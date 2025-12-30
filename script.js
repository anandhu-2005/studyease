pdfjsLib.GlobalWorkerOptions.workerSrc =
  "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";



async function readPDF(file) {
  // ✅ Let UI update first
  await new Promise(resolve => setTimeout(resolve, 0));

  console.time("PDF_READ");

  const arrayBuffer = await file.arrayBuffer();

  const loadingTask = pdfjsLib.getDocument({
    data: arrayBuffer,
    disableFontFace: true,   // 🚀 faster
    disableRange: true,
    disableStream: true
  });

  const pdf = await loadingTask.promise;

  let text = "";
  const MAX_PAGES = Math.min(pdf.numPages, 3); // ⚡ 3 pages is enough for summaries

  for (let i = 1; i <= MAX_PAGES; i++) {
    const page = await pdf.getPage(i);

    const content = await page.getTextContent({
      normalizeWhitespace: true,
      disableCombineTextItems: false
    });

    text += content.items.map(item => item.str).join(" ") + "\n";
  }

  console.timeEnd("PDF_READ");

  return text.trim();
}



async function simplify() {
  const textarea = document.getElementById("inputText");
  const pdfFile = document.getElementById("pdfUpload").files[0];
  const mode = document.getElementById("mode").value;
  const output = document.getElementById("output");

  let inputText = textarea.value.trim();

  if (!inputText && !pdfFile) {
    output.innerText = "⚠️ Please paste text or upload a PDF.";
    return;
  }

output.innerText = "⏳ Simplifying content...";


  // 📄 Read PDF if uploaded
  if (!inputText && pdfFile) {
    inputText = await readPDF(pdfFile);
  }

  try {
    const response = await fetch("https://studyease-backend.onrender.com/simplify", {
      method: "POST",
      headers: {
        "Content-Type": "application/json; charset=UTF-8"
      },
      body: JSON.stringify({
        text: inputText,
        mode: mode
      })
    });

    const data = await response.json();

    // ✅ CLEAN OUTPUT (KEEP NEWLINES)
    let cleanOutput = data.output
      .replace(/[!&]+\s*&\s*&\s*&[^a-zA-Z0-9\s.,;:!?()\-'"]+/g, "")
      .replace(/[ \t]+/g, " ")   // ❗ keep \n
      .trim();

    // ✅ BOLD FORMATTING
    let formatted = cleanOutput.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>");

    // ✅ MODE HANDLING
    if (mode === "bullets") {
      formatted = formatted
        .split("\n")
        .filter(line => line.trim() !== "")
        .map(line => `<li>${line.replace(/^(\*|-|→)\s*/, "")}</li>`)
        .join("");

      formatted = `<ul>${formatted}</ul>`;
    } else {
      formatted = formatted.replace(/\n/g, "<br>");
    }

    output.innerHTML = formatted;

    loadHistory();
  } catch (error) {
    output.innerText = "❌ Error processing text: " + error.message;
  }
}


async function loadHistory() {
  const historyDiv = document.getElementById("history");

  const res = await fetch("https://studyease-backend.onrender.com/history");
  const data = await res.json();

  historyDiv.innerHTML = "";

  data.forEach(item => {
    const card = document.createElement("div");
    card.className = "history-card";

    card.innerHTML = `
      <small>Mode: ${item.mode}</small>
      <p><strong>Input:</strong> ${item.input.slice(0, 100)}...</p>
      <p><strong>Output:</strong> ${item.output.slice(0, 150)}...</p>
    `;

    historyDiv.appendChild(card);
  });
}

window.onload = loadHistory;

function toggleHistory() {
  const section = document.getElementById("historySection");
  section.classList.toggle("hidden");
}

function downloadPDF() {
  const outputDiv = document.getElementById("output");
  
  // Get text content without HTML tags
  const text = outputDiv.innerText || outputDiv.textContent;

  if (!text.trim()) {
    alert("No content to download");
    return;
  }

  const { jsPDF } = window.jspdf;
  const doc = new jsPDF();

  // ✅ Use default Helvetica font (supports basic Latin characters)
  doc.setFont("helvetica");
  doc.setFontSize(12);

  // Split text into lines that fit the page width
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 15;
  const maxWidth = pageWidth - (margin * 2);
  
  const lines = doc.splitTextToSize(text, maxWidth);
  
  let y = margin;
  const lineHeight = 7;
  const pageHeight = doc.internal.pageSize.getHeight();

  lines.forEach(line => {
    // Check if we need a new page
    if (y + lineHeight > pageHeight - margin) {
      doc.addPage();
      y = margin;
    }
    
    doc.text(line, margin, y);
    y += lineHeight;
  });

  doc.save("StudyEase_Notes.pdf");
}
function toggleHistory() {
  const panel = document.getElementById("historyPanel");
  panel.classList.toggle("hidden");
}

async function clearHistory() {
  if (!confirm("Clear all history?")) return;

  await fetch("http://localhost:3000/history", {
    method: "DELETE"
  });

  document.getElementById("history").innerHTML = "";
}



