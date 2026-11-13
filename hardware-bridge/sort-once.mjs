const CAM = process.env.ESP32_CAM_URL || "http://10.89.106.228";
const MODEL = "http://127.0.0.1:8000";
const BRIDGE = "http://127.0.0.1:5050";
const SECRET = process.env.HARDWARE_BRIDGE_SECRET || "smart-waste-bridge-secret-token";
const MIN_CONFIDENCE = 0.70;

// Model class -> bin command. Classes not listed here open no bin.
const BIN_MAP = {
    organic: "ORGANIC",
    Bouteille_plastique: "RECYCLABLE",
    Brique_en_carton: "RECYCLABLE",
    Emballage_metallique: "RECYCLABLE",
    Papier_Carton: "RECYCLABLE",
    Verre: "RECYCLABLE",
};

// "node sort-once.mjs dry" shows the prediction but does not move any servo
const dryRun = process.argv.includes("dry");

async function main() {
    console.log("1. Capturing photo...");
    const photo = await fetch(`${CAM}/capture`, { signal: AbortSignal.timeout(10000) });
    if (!photo.ok) throw new Error(`Camera error ${photo.status}`);
    const jpeg = Buffer.from(await photo.arrayBuffer());
    console.log(`   Got ${jpeg.length} bytes`);

    console.log("2. Classifying...");
    const form = new FormData();
    form.append("image", new Blob([jpeg], { type: "image/jpeg" }), "waste.jpg");
    const res = await fetch(`${MODEL}/predict`, { method: "POST", body: form });
    if (!res.ok) throw new Error(`Model error ${res.status}: ${await res.text()}`);
    const { predicted_class, confidence } = await res.json();
    console.log(`   Model says: ${predicted_class} (${(confidence * 100).toFixed(1)}%)`);

    const command = BIN_MAP[predicted_class];
    if (!command) {
        console.log("3. This class has no bin. Nothing opened.");
        return;
    }
    if (confidence < MIN_CONFIDENCE) {
        console.log(`3. Confidence below ${MIN_CONFIDENCE * 100}%. Nothing opened.`);
        return;
    }
    if (dryRun) {
        console.log(`3. DRY RUN: would send ${command}. Nothing sent.`);
        return;
    }

    console.log(`3. Sending ${command} to the bridge...`);
    const cmd = await fetch(`${BRIDGE}/command`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-hardware-bridge-secret": SECRET },
        body: JSON.stringify({ command }),
    });
    console.log("   Bridge replied:", await cmd.json());
}

main().catch((e) => console.error("FAILED:", e.message));