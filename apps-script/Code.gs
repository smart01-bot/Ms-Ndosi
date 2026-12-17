/**
 * Ms Ndosi lightweight order register.
 * Bind this script to the private Google Sheet used for order records.
 * Public endpoint accepts new order records only; it never returns sheet rows.
 */
const ORDER_SHEET_NAME = "Orders";
const ORDER_HEADERS = [
  "Order Reference", "Received At", "Order Status", "WhatsApp Handoff",
  "Customer Name", "Customer Phone", "Fulfilment Preference", "Location",
  "Items", "Estimated Total (TZS)", "Customer Notes", "WhatsApp Message", "Source"
];

/** Run once from Apps Script while signed in as the Sheet owner. */
function setupOrderRegister() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  if (!spreadsheet) throw new Error("Open Apps Script from the Ms Ndosi Sheet (Extensions > Apps Script).");
  spreadsheet.setSpreadsheetTimeZone("Africa/Dar_es_Salaam");
  PropertiesService.getScriptProperties().setProperty("SPREADSHEET_ID", spreadsheet.getId());
  const sheet = getOrCreateOrdersSheet_(spreadsheet);
  sheet.setFrozenRows(1);
  sheet.getRange(1, 1, 1, ORDER_HEADERS.length)
    .setFontWeight("bold").setBackground("#234220").setFontColor("#ffffff");
  [180,160,190,260,180,150,180,220,420,180,300,500,190]
    .forEach(function(width,index){ sheet.setColumnWidth(index + 1,width); });
  return "Ms Ndosi order register is ready.";
}

/** Health check only; no customer or order data is returned. */
function doGet() {
  return jsonOutput_({ ok:true, service:"Ms Ndosi order register" });
}

/** Public write-only endpoint called by the storefront using sendBeacon. */
function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    const raw = e && e.postData && e.postData.contents;
    if (!raw || raw.length > 30000) return jsonOutput_({ok:false,error:"Invalid request."});
    const data = JSON.parse(raw);
    if (cleanText_(data.website,200)) return jsonOutput_({ok:true}); // honeypot

    const customer = data.customer || {};
    const name = cleanText_(customer.name,100);
    const phone = cleanText_(customer.phone,35);
    const fulfilment = cleanText_(data.fulfilment,60);
    const location = cleanText_(data.location,180);
    const whatsappMessage = cleanText_(data.whatsappMessage,12000);
    const items = Array.isArray(data.items) ? data.items.slice(0,30) : [];
    if (!name || !phone || !items.length || !whatsappMessage) {
      return jsonOutput_({ok:false,error:"Required order details are missing."});
    }

    const cleanItems = items.map(function(item) {
      return {
        id: cleanText_(item && item.id,60),
        name: cleanText_(item && item.name,140),
        category: cleanText_(item && item.category,80),
        quantity: Math.max(1,Math.min(99,Number(item && item.quantity) || 1)),
        price: cleanText_(item && item.price,60)
      };
    }).filter(function(item){ return item.name; });
    if (!cleanItems.length) return jsonOutput_({ok:false,error:"No valid items."});

    lock.waitLock(10000);
    const spreadsheetId = PropertiesService.getScriptProperties().getProperty("SPREADSHEET_ID");
    if (!spreadsheetId) throw new Error("Run setupOrderRegister() once from the bound Sheet first.");
    const spreadsheet = SpreadsheetApp.openById(spreadsheetId);
    const sheet = getOrCreateOrdersSheet_(spreadsheet);

    const cache = CacheService.getScriptCache();
    const duplicateKey = "order_" + digestKey_(phone + "|" + JSON.stringify(cleanItems));
    const previousRef = cache.get(duplicateKey);
    if (previousRef) return jsonOutput_({ok:true,duplicate:true,orderReference:previousRef});

    const now = new Date();
    const timezone = spreadsheet.getSpreadsheetTimeZone() || "Africa/Dar_es_Salaam";
    const orderReference = "ND-" + Utilities.formatDate(now,timezone,"yyyyMMdd") + "-" +
      Utilities.getUuid().slice(0,6).toUpperCase();
    const total = Number(data.estimatedTotal);
    const estimatedTotal = Number.isFinite(total) && total > 0 ? total : "";

    sheet.appendRow([
      orderReference,
      Utilities.formatDate(now,timezone,"yyyy-MM-dd HH:mm:ss"),
      "New — verify WhatsApp",
      cleanText_(data.whatsappHandoff,180) || "Prepared — customer send not verified",
      sheetCell_(name,100),
      sheetCell_(phone,35),
      sheetCell_(fulfilment,60),
      sheetCell_(location,180),
      sheetCell_(JSON.stringify(cleanItems),12000),
      estimatedTotal,
      sheetCell_(data.notes,1000),
      sheetCell_(whatsappMessage,12000),
      "Ms Ndosi storefront"
    ]);
    cache.put(duplicateKey,orderReference,60);
    return jsonOutput_({ok:true,orderReference:orderReference});
  } catch (error) {
    console.error(error && error.stack ? error.stack : error);
    return jsonOutput_({ok:false,error:"The order could not be recorded."});
  } finally {
    if (lock.hasLock()) lock.releaseLock();
  }
}

function getOrCreateOrdersSheet_(spreadsheet) {
  let sheet = spreadsheet.getSheetByName(ORDER_SHEET_NAME);
  if (!sheet) sheet = spreadsheet.insertSheet(ORDER_SHEET_NAME);
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1,1,1,ORDER_HEADERS.length).setValues([ORDER_HEADERS]);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function cleanText_(value,maxLength) {
  return String(value == null ? "" : value)
    .replace(/\u0000/g,"").replace(/\r\n?/g,"\n").slice(0,maxLength).trim();
}

/** Stop customer-entered values from being interpreted as spreadsheet formulas. */
function sheetCell_(value,maxLength) {
  const text = cleanText_(value,maxLength);
  return /^[\s]*[=+\-@]/.test(text) ? "'" + text : text;
}

function digestKey_(value) {
  const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,value,Utilities.Charset.UTF_8);
  return bytes.map(function(byte){ return ("0" + (byte & 255).toString(16)).slice(-2); }).join("").slice(0,40);
}

function jsonOutput_(value) {
  return ContentService.createTextOutput(JSON.stringify(value))
    .setMimeType(ContentService.MimeType.JSON);
}
