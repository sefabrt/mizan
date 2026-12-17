import fs from "node:fs";
import path from "node:path";

const srcDir = path.resolve(process.cwd(), "..", "data", "latest");
const dstDir = path.resolve(process.cwd(), "public", "data");

if (!fs.existsSync(srcDir)) {
  console.error("Kaynak veri klasörü bulunamadı:", srcDir);
  process.exit(1);
}

fs.mkdirSync(dstDir, { recursive: true });
for (const file of fs.readdirSync(srcDir)) {
  if (file.endsWith(".json")) {
    fs.copyFileSync(path.join(srcDir, file), path.join(dstDir, file));
  }
}
console.log("JSON verileri public/data/ içine kopyalandı.");
