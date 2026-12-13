import fs from "node:fs/promises";
import path from "node:path";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { createCanvas } from "@napi-rs/canvas";
import mammoth from "mammoth";
import ExcelJS from "exceljs";
import { getRoot } from "./workspace.js";

const MAX_FILE_BYTES = 50 * 1024 * 1024;
const DEFAULT_MAX_CHARS = 50000;
const MAX_PDF_PAGES_PER_CALL = 200;
const MIN_EMBEDDED_TEXT_LENGTH = 20;

function cleanText(value) {
  return String(value ?? "").replace(/\u0000/g, "").trim();
}

function valueToText(value) {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "object") {
    if (Array.isArray(value.richText)) {
      return value.richText.map((part) => part.text || "").join("");
    }
    if (value.text && typeof value.text === "string") return value.text;
    if (value.hyperlink) return value.text || value.hyperlink;
    if (value.formula) {
      const result = value.result;
      return result === undefined
        ? `=${value.formula}`
        : `${result} [فرمول: =${value.formula}]`;
    }
    if (value.error) return value.error;
    try {
      return JSON.stringify(value);
    } catch {
      return "[مقدار غیرقابل نمایش]";
    }
  }
  return String(value);
}

function validateRange(start, end, label) {
  if (start !== undefined && (!Number.isInteger(start) || start < 1)) {
    throw new Error(`${label} باید عدد صحیح مثبت باشد.`);
  }
  if (end !== undefined && (!Number.isInteger(end) || end < 1)) {
    throw new Error(`${label} باید عدد صحیح مثبت باشد.`);
  }
  if (start !== undefined && end !== undefined && end < start) {
    throw new Error(`بازه ${label} نامعتبر است.`);
  }
}

async function renderPageToPng(page, outputPath) {
  const baseViewport = page.getViewport({ scale: 1 });
  const scale = Math.min(2, 2400 / Math.max(baseViewport.width, baseViewport.height));
  const viewport = page.getViewport({ scale: Math.max(0.5, scale) });
  const canvas = createCanvas(
    Math.ceil(viewport.width),
    Math.ceil(viewport.height)
  );
  const context = canvas.getContext("2d");

  await page.render({ canvasContext: context, viewport }).promise;
  await fs.writeFile(outputPath, canvas.toBuffer("image/png"));
}

async function readPdf(buffer, options, selectedProjectRoot = null) {
  const {
    pageStart = 1,
    pageEnd,
    maxChars = DEFAULT_MAX_CHARS
  } = options;

  validateRange(pageStart, pageEnd, "صفحه");
  const loadingTask = getDocument({
    data: new Uint8Array(buffer),
    useSystemFonts: true,
    isEvalSupported: false
  });

  let pdf;
  let tempDirectory;
  const output = [];
  let usedChars = 0;
  let textPages = 0;
  let imagePages = 0;

  try {
    pdf = await loadingTask.promise;
    const totalPages = pdf.numPages;
    const first = pageStart || 1;
    const last = Math.min(pageEnd || totalPages, totalPages);

    if (first > totalPages) {
      throw new Error(`این PDF فقط ${totalPages} صفحه دارد؛ صفحه شروع خارج از محدوده است.`);
    }
    if (last - first + 1 > MAX_PDF_PAGES_PER_CALL) {
      throw new Error(`در هر فراخوانی حداکثر ${MAX_PDF_PAGES_PER_CALL} صفحه قابل پردازش است. بازه صفحات را کوچک‌تر کنید.`);
    }

    output.push(`نوع فایل: PDF\nتعداد صفحات: ${totalPages}\nصفحات پردازش‌شده: ${first} تا ${last}\nروش: استخراج متن تعبیه‌شده؛ بدون OCR\n`);

    for (let pageNumber = first; pageNumber <= last; pageNumber += 1) {
      const page = await pdf.getPage(pageNumber);
      try {
        const textContent = await page.getTextContent();
        const pageText = cleanText(
          textContent.items
            .map((item) => {
              const part = item.str || "";
              return item.hasEOL ? `${part}\n` : part;
            })
            .join(" ")
        );

        if (pageText.length >= MIN_EMBEDDED_TEXT_LENGTH) {
          const section = `\n--- صفحه ${pageNumber} | متن PDF ---\n${pageText}\n`;
          if (usedChars + section.length > maxChars) {
            output.push("\n[خروجی متن به سقف طول مجاز رسید؛ برای ادامه، بازه صفحات را کوچک‌تر کنید.]");
            break;
          }
          output.push(section);
          usedChars += section.length;
          textPages += 1;
          continue;
        }

        if (!tempDirectory) {
          const root = selectedProjectRoot || await getRoot();
          const tempBase = path.join(root, ".hadex-temp", "pdf-pages");
          await fs.mkdir(tempBase, { recursive: true });
          tempDirectory = await fs.mkdtemp(path.join(tempBase, "render-"));
        }

        const imageName = `page-${pageNumber}.png`;
        const imagePath = path.join(tempDirectory, imageName);
        await renderPageToPng(page, imagePath);
        const root = selectedProjectRoot || await getRoot();
        const relativeImagePath = path.relative(root, imagePath).split(path.sep).join("/");
        output.push(`\n--- صفحه ${pageNumber} | صفحه تصویری ---\nاین صفحه متن قابل استخراج ندارد و به PNG تبدیل شده است. برای خواندن محتوای واقعی، ابزار read_image را برای این مسیر فراخوانی کن:\n${relativeImagePath}\n`);
        imagePages += 1;
      } finally {
        page.cleanup();
      }
    }

    output.push(`\nخلاصه: ${textPages} صفحه دارای متن استخراج‌شده؛ ${imagePages} صفحه به PNG تبدیل شد. OCR در این مسیر وجود ندارد.`);
    if (imagePages > 0) {
      output.push("\nصفحات PNG را یکی‌یکی و به‌ترتیب با read_image بخوان؛ پس از خواندن موفق هر تصویر، فایل PNG موقت همان صفحه را حذف کن.");
    }
    return output.join("");
  } catch (error) {
    if (tempDirectory) await fs.rm(tempDirectory, { recursive: true, force: true }).catch(() => {});
    throw error;
  } finally {
    await loadingTask.destroy().catch(() => {});
  }
}

async function readWord(buffer, maxChars) {
  const result = await mammoth.extractRawText({ buffer });
  const text = cleanText(result.value);
  if (!text) return "نوع فایل: Word (DOCX)\nاین سند باز شد، اما متن قابل استخراجی داخل آن وجود ندارد.";
  const warnings = result.messages?.length
    ? `\nهشدارهای تبدیل: ${result.messages.map((item) => item.message).join(" | ")}`
    : "";
  return `نوع فایل: Word (DOCX)\nحجم متن استخراج‌شده: ${text.length} نویسه\n\n${text.slice(0, maxChars)}${text.length > maxChars ? "\n\n[ادامه متن به سقف خروجی رسید.]" : ""}${warnings}`;
}

async function readExcel(buffer, options) {
  const { sheetName, maxChars = DEFAULT_MAX_CHARS } = options;
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);

  const sheets = sheetName
    ? workbook.worksheets.filter((sheet) => sheet.name === sheetName)
    : workbook.worksheets;

  if (sheetName && sheets.length === 0) {
    throw new Error(`شیتی با نام "${sheetName}" در این فایل پیدا نشد.`);
  }

  const output = [
    `نوع فایل: Excel (XLSX)\nتعداد شیت‌ها: ${workbook.worksheets.length}\nشیت‌های موجود: ${workbook.worksheets.map((sheet) => sheet.name).join("، ")}\n`
  ];
  let usedChars = output[0].length;

  for (const sheet of sheets) {
    output.push(`\n--- شیت: ${sheet.name} | ${sheet.rowCount} ردیف | ${sheet.columnCount} ستون ---\n`);
    let rowCount = 0;
    sheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
      if (rowCount >= 2000 || usedChars >= maxChars) return;
      const cells = row.values.slice(1).map(valueToText);
      const line = `ردیف ${rowNumber}: ${cells.join(" | ")}\n`;
      output.push(line);
      usedChars += line.length;
      rowCount += 1;
    });
    if (sheet.rowCount > rowCount) {
      output.push("[بخشی از ردیف‌ها نمایش داده نشد؛ سقف ۲۰۰۰ ردیف یا طول خروجی اعمال شد.]\n");
    }
    if (usedChars >= maxChars) break;
  }

  let result = output.join("");
  if (result.length > maxChars) {
    result = result.slice(0, maxChars) + "\n\n[خروجی به سقف طول مجاز رسید.]";
  }
  return result;
}

export async function readDocument(filePath, options = {}, selectedProjectRoot = null) {
  const extension = path.extname(filePath).toLowerCase();
  const supported = new Set([".pdf", ".docx", ".xlsx"]);
  if (!supported.has(extension)) {
    throw new Error("فرمت پشتیبانی نمی‌شود. فقط PDF، DOCX و XLSX قابل خواندن هستند؛ فایل XLS قدیمی پشتیبانی نمی‌شود.");
  }

  const stat = await fs.stat(filePath);
  if (!stat.isFile()) throw new Error("مسیر انتخاب‌شده یک فایل معمولی نیست.");
  if (stat.size === 0) throw new Error("فایل خالی است و محتوایی برای خواندن ندارد.");
  if (stat.size > MAX_FILE_BYTES) {
    throw new Error(`حجم فایل از سقف ${MAX_FILE_BYTES / 1024 / 1024} مگابایت بیشتر است.`);
  }

  const buffer = await fs.readFile(filePath);
  const maxChars = Math.min(
    100000,
    Math.max(1000, Number.isInteger(options.maxChars) ? options.maxChars : DEFAULT_MAX_CHARS)
  );

  if (extension === ".pdf") {
    if (buffer.subarray(0, 5).toString("ascii") !== "%PDF-") {
      throw new Error("امضای فایل با فرمت PDF مطابقت ندارد.");
    }
    return await readPdf(buffer, { ...options, maxChars }, selectedProjectRoot);
  }

  if (buffer[0] !== 0x50 || buffer[1] !== 0x4b) {
    throw new Error("ساختار فایل با قالب فشرده Office (DOCX/XLSX) مطابقت ندارد.");
  }

  if (extension === ".docx") {
    return await readWord(buffer, maxChars);
  }

  return await readExcel(buffer, { ...options, maxChars });
}

export default readDocument;
