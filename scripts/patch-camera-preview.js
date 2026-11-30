const fs = require("node:fs");
const path = require("node:path");

const target = path.join(path.dirname(require.resolve("expo-camera/package.json")), "android/src/main/java/expo/modules/camera/ExpoCameraView.kt");
const original = "  private var previewView = PreviewView(context).apply {\n    elevation = 0f\n  }";
const patched = "  private var previewView = PreviewView(context).apply {\n    // A TextureView keeps the barcode preview inside the rounded scanner frame.\n    implementationMode = PreviewView.ImplementationMode.COMPATIBLE\n    elevation = 0f\n  }";

try {
  const source = fs.readFileSync(target, "utf8").replace(/\r\n/g, "\n");
  if (source.includes(original)) fs.writeFileSync(target, source.replace(original, patched), "utf8");
  else if (!source.includes(patched)) throw new Error("Unexpected expo-camera PreviewView source. Review the barcode preview patch before building.");
  console.log("Camera preview clipping patch ready.");
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
