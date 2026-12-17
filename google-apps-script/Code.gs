const FOLDER_NAME = "SheCare Voice Recordings";
const SHEET_NAME = "SheCare Recording Submissions";

function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents);
    if (!data.participant || !data.recordings || data.recordings.length !== 10) {
      throw new Error("Expected participant details and exactly 10 recordings.");
    }

    const folder = getOrCreateFolder_(FOLDER_NAME);
    const safeParticipant = String(data.participant).replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 50);
    const submissionId = Utilities.getUuid();
    const rows = [];

    data.recordings.forEach((recording, index) => {
      const bytes = Utilities.base64Decode(recording.base64);
      const mimeType = recording.mimeType || "audio/webm";
      const blob = Utilities.newBlob(bytes, mimeType, recording.filename || `recording_${index + 1}.webm`);
      const fileName = `${safeParticipant}_${submissionId}_${recording.key}.webm`;
      const file = folder.createFile(blob).setName(fileName);
      rows.push([
        new Date(),
        submissionId,
        data.participant,
        data.language || "",
        recording.key,
        fileName,
        file.getId()
      ]);
    });

    const sheet = getOrCreateSheet_();
    if (rows.length) {
      sheet.getRange(sheet.getLastRow() + 1, 1, rows.length, rows[0].length).setValues(rows);
    }

    return ContentService
      .createTextOutput(JSON.stringify({ ok: true, submissionId, filesSaved: rows.length }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ ok: false, error: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function getOrCreateFolder_(name) {
  const folders = DriveApp.getFoldersByName(name);
  return folders.hasNext() ? folders.next() : DriveApp.createFolder(name);
}

function getOrCreateSheet_() {
  const props = PropertiesService.getScriptProperties();
  let id = props.getProperty("SHEET_ID");
  if (id) return SpreadsheetApp.openById(id).getSheets()[0];

  const ss = SpreadsheetApp.create(SHEET_NAME);
  const sheet = ss.getSheets()[0];
  sheet.appendRow(["Submitted At", "Submission ID", "Participant", "Language", "Recording Type", "File Name", "Drive File ID"]);
  props.setProperty("SHEET_ID", ss.getId());
  return sheet;
}
