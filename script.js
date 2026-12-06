import { FFmpeg } from "https://cdn.jsdelivr.net/npm/@ffmpeg/ffmpeg@0.12.15/dist/esm/index.js";
import { toBlobURL } from "https://cdn.jsdelivr.net/npm/@ffmpeg/util@0.12.2/dist/esm/index.js";

/*
  YANKAD MEDIA CONVERTER
  Browser-based video-to-MP3 conversion.

  This file expects the page to contain these elements:
  #videoInput, #quality, #convertBtn, #status, #progress,
  #downloadLink, #fileName, and #fileSize.

  If your HTML uses different IDs, update the selectors below to match.
*/

const videoInput =
  document.querySelector("#videoInput") ||
  document.querySelector("#fileInput") ||
  document.querySelector('input[type="file"]');

const qualitySelect =
  document.querySelector("#quality") ||
  document.querySelector("#audioQuality");

const convertButton =
  document.querySelector("#convertBtn") ||
  document.querySelector("#convertButton") ||
  document.querySelector("#convert");

const statusText =
  document.querySelector("#status") ||
  document.querySelector("#statusText");

const progressBar =
  document.querySelector("#progress") ||
  document.querySelector("#progressBar");

const downloadLink =
  document.querySelector("#downloadLink") ||
  document.querySelector("#downloadBtn");

const fileNameText = document.querySelector("#fileName");
const fileSizeText = document.querySelector("#fileSize");

const MAX_FILE_SIZE = 100 * 1024 * 1024; // 100 MB
const MP3_MIME_TYPE = "audio/mpeg";

let ffmpeg = null;
let ffmpegLoading = false;
let currentOutputUrl = null;

function setStatus(message, type = "") {
  if (!statusText) return;
  statusText.textContent = message;
  statusText.dataset.state = type;
}

function setProgress(value) {
  const percent = Math.max(0, Math.min(100, Number(value) || 0));

  if (progressBar) {
    if ("value" in progressBar) {
      progressBar.value = percent;
    }
    progressBar.style.width = `${percent}%`;
    progressBar.setAttribute("aria-valuenow", String(percent));
  }
}

function setBusy(isBusy) {
  if (convertButton) {
    convertButton.disabled = isBusy;
    convertButton.textContent = isBusy ? "Please wait..." : "Convert to MP3";
  }
}

function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 Bytes";

  const units = ["Bytes", "KB", "MB", "GB"];
  const index = Math.min(
    Math.floor(Math.log(bytes) / Math.log(1024)),
    units.length - 1
  );

  return `${(bytes / 1024 ** index).toFixed(index === 0 ? 0 : 2)} ${units[index]}`;
}

function safeFileName(name) {
  const withoutExtension = name.replace(/\.[^/.]+$/, "");
  const cleaned = withoutExtension
    .replace(/[^\w\- ]+/g, "")
    .trim()
    .replace(/\s+/g, "-");

  return cleaned || "converted-audio";
}

function getSelectedBitrate() {
  const selected = qualitySelect?.value || "192";
  const allowed = ["128", "192", "320"];
  return allowed.includes(String(selected)) ? String(selected) : "192";
}

function getWorkerBootstrapURL() {
  const workerCode = `
    import "https://cdn.jsdelivr.net/npm/@ffmpeg/ffmpeg@0.12.15/dist/esm/worker.js";
  `;
  return URL.createObjectURL(
    new Blob([workerCode], { type: "text/javascript" })
  );
}

async function loadFFmpeg() {
  if (ffmpeg?.loaded) return ffmpeg;
  if (ffmpegLoading) {
    while (ffmpegLoading) {
      await new Promise((resolve) => setTimeout(resolve, 150));
    }
    if (ffmpeg?.loaded) return ffmpeg;
  }

  ffmpegLoading = true;
  setStatus("Loading audio converter. Please wait...");

  try {
    ffmpeg = new FFmpeg();

    ffmpeg.on("log", ({ message }) => {
      console.log("[FFmpeg]", message);
    });

    ffmpeg.on("progress", ({ progress }) => {
      if (Number.isFinite(progress)) {
        setProgress(Math.round(progress * 100));
      }
    });

    const baseURL =
      "https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/umd";

    const workerURL = getWorkerBootstrapURL();

    try {
      await ffmpeg.load({
        classWorkerURL: workerURL,
        coreURL: await toBlobURL(`${baseURL}/ffmpeg-core.js`, "text/javascript"),
        wasmURL: await toBlobURL(`${baseURL}/ffmpeg-core.wasm`, "application/wasm")
      });
    } finally {
      URL.revokeObjectURL(workerURL);
    }

    setStatus("Converter ready. Select a video to begin.");
    return ffmpeg;
  } catch (error) {
    console.error("FFmpeg loading error:", error);
    ffmpeg = null;
    throw new Error(
      "Failed to load FFmpeg. Check your internet connection, then refresh the page and try again."
    );
  } finally {
    ffmpegLoading = false;
  }
}

function clearPreviousDownload() {
  if (currentOutputUrl) {
    URL.revokeObjectURL(currentOutputUrl);
    currentOutputUrl = null;
  }

  if (downloadLink) {
    downloadLink.removeAttribute("href");
    downloadLink.removeAttribute("download");
    downloadLink.hidden = true;
    downloadLink.textContent = "Download MP3";
  }
}

function getSelectedVideo() {
  const file = videoInput?.files?.[0];

  if (!file) {
    throw new Error("Please choose a video file first.");
  }

  if (file.size > MAX_FILE_SIZE) {
    throw new Error("This video is larger than 100 MB. Please choose a smaller video.");
  }

  if (file.size === 0) {
    throw new Error("The selected file is empty. Please choose another video.");
  }

  return file;
}

async function convertVideoToMP3() {
  clearPreviousDownload();
  setProgress(0);

  let inputName = null;
  let outputName = null;

  try {
    const file = getSelectedVideo();
    const bitrate = getSelectedBitrate();

    inputName = `input-${Date.now()}`;
    outputName = `${safeFileName(file.name)}.mp3`;

    setBusy(true);
    setStatus("Preparing your video...");
    if (fileNameText) fileNameText.textContent = file.name;
    if (fileSizeText) fileSizeText.textContent = formatBytes(file.size);

    const engine = await loadFFmpeg();

    setStatus("Reading video...");
    await engine.writeFile(
      inputName,
      new Uint8Array(await file.arrayBuffer())
    );

    setStatus(`Converting to MP3 at ${bitrate} kbps...`);
    await engine.exec([
      "-i", inputName,
      "-vn",
      "-codec:a", "libmp3lame",
      "-b:a", `${bitrate}k`,
      "-ar", "44100",
      "-ac", "2",
      outputName
    ]);

    setStatus("Preparing your MP3...");
    const outputData = await engine.readFile(outputName);
    const audioBlob = new Blob([outputData.buffer], {
      type: MP3_MIME_TYPE
    });

    currentOutputUrl = URL.createObjectURL(audioBlob);

    if (downloadLink) {
      downloadLink.href = currentOutputUrl;
      downloadLink.download = outputName;
      downloadLink.hidden = false;
      downloadLink.textContent = "Download MP3";
      downloadLink.setAttribute("aria-label", `Download ${outputName}`);
    } else {
      const temporaryLink = document.createElement("a");
      temporaryLink.href = currentOutputUrl;
      temporaryLink.download = outputName;
      temporaryLink.click();
    }

    setProgress(100);
    setStatus("Conversion complete. Your MP3 is ready.", "success");
  } catch (error) {
    console.error("Conversion error:", error);
    setStatus(error?.message || "Something went wrong during conversion.", "error");
    setProgress(0);
  } finally {
    if (ffmpeg?.loaded) {
      try {
        if (inputName) await ffmpeg.deleteFile(inputName);
        if (outputName) await ffmpeg.deleteFile(outputName);
      } catch (cleanupError) {
        console.warn("Temporary-file cleanup warning:", cleanupError);
      }
    }

    setBusy(false);
  }
}

if (!videoInput || !convertButton) {
  console.error(
    "YANKAD MEDIA CONVERTER: Required HTML elements were not found. " +
    "Check that your video input and convert button selectors match your HTML."
  );
} else {
  videoInput.addEventListener("change", () => {
    clearPreviousDownload();
    setProgress(0);

    const file = videoInput.files?.[0];
    if (!file) {
      setStatus("No video selected.");
      return;
    }

    if (fileNameText) fileNameText.textContent = file.name;
    if (fileSizeText) fileSizeText.textContent = formatBytes(file.size);

    if (file.size > MAX_FILE_SIZE) {
      setStatus("This video is larger than 100 MB. Please choose a smaller video.", "error");
      return;
    }

    setStatus("Video selected. Choose quality and tap Convert to MP3.");
  });

  convertButton.addEventListener("click", convertVideoToMP3);
}

window.addEventListener("beforeunload", () => {
  if (currentOutputUrl) URL.revokeObjectURL(currentOutputUrl);
});
