import { FFmpeg } from "https://unpkg.com/@ffmpeg/ffmpeg@0.12.15/dist/esm/index.js";
import { toBlobURL } from "https://unpkg.com/@ffmpeg/util@0.12.2/dist/esm/index.js";

const input = document.getElementById("videoInput");
const dropZone = document.getElementById("dropZone");
const convertBtn = document.getElementById("convertBtn");
const quality = document.getElementById("quality");
const fileInfo = document.getElementById("fileInfo");
const fileName = document.getElementById("fileName");
const fileSize = document.getElementById("fileSize");
const progressArea = document.getElementById("progressArea");
const progressFill = document.getElementById("progressFill");
const progressPercent = document.getElementById("progressPercent");
const statusText = document.getElementById("statusText");
const progressHint = document.getElementById("progressHint");
const result = document.getElementById("result");
const resultName = document.getElementById("resultName");
const downloadLink = document.getElementById("downloadLink");
const errorBox = document.getElementById("errorBox");
let selectedFile = null;
let ffmpeg = null;
let isLoading = false;
let outputUrl = null;

document.getElementById("year").textContent = new Date().getFullYear();

function showError(message) {
  errorBox.textContent = message;
  errorBox.classList.remove("hidden");
}
function clearMessages() {
  errorBox.classList.add("hidden");
  result.classList.add("hidden");
  progressArea.classList.add("hidden");
}
function formatBytes(bytes) {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
function safeBaseName(name) {
  return name.replace(/\.[^.]+$/, "").replace(/[^\w\-]+/g, "_").slice(0, 70) || "converted_audio";
}
function chooseFile(file) {
  clearMessages();
  if (!file) return;
  if (file.size === 0) return showError("That file is empty. Please choose another video.");
  if (file.size > 250 * 1024 * 1024) {
    return showError("This video is larger than 250 MB. On a phone, try a shorter or smaller video to reduce memory use.");
  }
  if (file.type && !file.type.startsWith("video/") && !/\.(mp4|mov|mkv|webm|avi|m4v)$/i.test(file.name)) {
    return showError("Please select a video file.");
  }
  selectedFile = file;
  fileName.textContent = file.name;
  fileSize.textContent = formatBytes(file.size);
  fileInfo.classList.remove("hidden");
  convertBtn.disabled = false;
}
input.addEventListener("change", () => chooseFile(input.files?.[0]));
document.getElementById("removeFile").addEventListener("click", () => {
  selectedFile = null;
  input.value = "";
  fileInfo.classList.add("hidden");
  convertBtn.disabled = true;
  clearMessages();
});
for (const eventName of ["dragenter", "dragover"]) {
  dropZone.addEventListener(eventName, e => { e.preventDefault(); dropZone.classList.add("dragover"); });
}
for (const eventName of ["dragleave", "drop"]) {
  dropZone.addEventListener(eventName, e => { e.preventDefault(); dropZone.classList.remove("dragover"); });
}
dropZone.addEventListener("drop", e => chooseFile(e.dataTransfer?.files?.[0]));

async function getFFmpeg() {
  if (ffmpeg?.loaded) return ffmpeg;
  if (isLoading) throw new Error("The converter is already loading. Please wait.");
  isLoading = true;
  try {
    const instance = new FFmpeg();
    instance.on("progress", ({ progress }) => {
      const percent = Math.max(0, Math.min(99, Math.round(progress * 100)));
      progressFill.style.width = `${percent}%`;
      progressPercent.textContent = `${percent}%`;
      statusText.textContent = "Converting audio…";
    });
    instance.on("log", ({ message }) => {
      // FFmpeg diagnostic messages are intentionally not shown to visitors.
    });
    const baseURL = "https://unpkg.com/@ffmpeg/core@0.12.10/dist/umd";
    statusText.textContent = "Loading conversion engine…";
    progressHint.textContent = "The first load may take a little time and uses mobile data.";
    await instance.load({
      coreURL: await toBlobURL(`${baseURL}/ffmpeg-core.js`, "text/javascript"),
      wasmURL: await toBlobURL(`${baseURL}/ffmpeg-core.wasm`, "application/wasm")
    });
    ffmpeg = instance;
    return ffmpeg;
  } finally {
    isLoading = false;
  }
}

convertBtn.addEventListener("click", async () => {
  if (!selectedFile || convertBtn.disabled) return;
  clearMessages();
  convertBtn.disabled = true;
  progressArea.classList.remove("hidden");
  progressFill.style.width = "0%";
  progressPercent.textContent = "0%";
  statusText.textContent = "Starting converter…";
  progressHint.textContent = "Keep this page open while converting. Large videos may take several minutes.";
  let inputName = `input_${Date.now()}`;
  let outputName = `${safeBaseName(selectedFile.name)}.mp3`;
  try {
    const engine = await getFFmpeg();
    const extension = (selectedFile.name.match(/\.([^.]+)$/)?.[1] || "mp4").toLowerCase().replace(/[^a-z0-9]/g, "");
    inputName += `.${extension}`;
    statusText.textContent = "Preparing your video…";
    await engine.writeFile(inputName, new Uint8Array(await selectedFile.arrayBuffer()));
    statusText.textContent = "Converting audio…";
    progressHint.textContent = "Do not switch off your phone or close this tab.";
    const bitrate = quality.value;
    await engine.exec([
      "-i", inputName,
      "-vn",
      "-map", "0:a:0",
      "-codec:a", "libmp3lame",
      "-b:a", bitrate,
      "-y", outputName
    ]);
    const data = await engine.readFile(outputName);
    if (!data || data.length === 0) throw new Error("No audio was produced. The video may not contain an audio track.");
    const blob = new Blob([data], { type: "audio/mpeg" });
    if (outputUrl) URL.revokeObjectURL(outputUrl);
    outputUrl = URL.createObjectURL(blob);
    downloadLink.href = outputUrl;
    downloadLink.download = outputName;
    resultName.textContent = outputName;
    result.classList.remove("hidden");
    progressFill.style.width = "100%";
    progressPercent.textContent = "100%";
    statusText.textContent = "Conversion complete";
    progressHint.textContent = `MP3 size: ${formatBytes(blob.size)}`;
    try { await engine.deleteFile(inputName); await engine.deleteFile(outputName); } catch (_) {}
  } catch (error) {
    console.error(error);
    let message = error?.message || "Something went wrong during conversion.";
    if (/memory|allocation|out of bounds/i.test(message)) {
      message = "Your phone ran out of memory while converting. Try a shorter or smaller video.";
    } else if (/does not contain any stream|matches no streams|stream map/i.test(message)) {
      message = "No audio track was found in this video.";
    } else {
      message += " Check your internet connection for the first converter load, then try again with a supported video.";
    }
    showError(message);
    statusText.textContent = "Conversion could not finish";
  } finally {
    convertBtn.disabled = !selectedFile;
  }
});

window.addEventListener("beforeunload", () => {
  if (outputUrl) URL.revokeObjectURL(outputUrl);
});
