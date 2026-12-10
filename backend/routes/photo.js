const express = require("express");
const fs = require("fs");
const path = require("path");
const verifyToken = require("../middleware/auth");
const { db, admin } = require("../services/firebase");
const { analyzeMilestonePhoto } = require("../services/hairModel");

const router = express.Router();
const UPLOADS_ROOT = path.join(__dirname, "..", "uploads", "milestones");

router.post("/upload-milestone", verifyToken, async (req, res) => {
  try {
    const userId = req.user.uid;
    const { imageBase64, imagesBase64, currentDay, mimeType = "image/jpeg" } = req.body;

    const base64List = imagesBase64 || (imageBase64 ? [imageBase64] : []);

    if (!base64List.length || !currentDay) {
      return res.status(400).json({ error: "Images and currentDay required." });
    }

    // Store milestone photos locally on Express backend (no Firebase Storage / Blaze plan required)
    const userDir = path.join(UPLOADS_ROOT, userId);
    fs.mkdirSync(userDir, { recursive: true });

    const ext = mimeType.includes("png") ? "png" : "jpg";
    const imageUrls = [];

    for (let i = 0; i < base64List.length; i++) {
      const cleanBase64 = base64List[i].includes(",")
        ? base64List[i].split(",", 2)[1]
        : base64List[i];
      const fileName = `day${currentDay}_${Date.now()}_${i}.${ext}`;
      const filePath = path.join(userDir, fileName);
      fs.writeFileSync(filePath, Buffer.from(cleanBase64, "base64"));

      const baseUrl = `${req.protocol}://${req.get("host")}`;
      imageUrls.push(`${baseUrl}/uploads/milestones/${userId}/${fileName}`);
    }

    const userRef = db.collection("users").doc(userId);
    const userDoc = await userRef.get();
    const prevPresent = userDoc.exists ? userDoc.data().presentData : null;

    const { improvementMetric } = await analyzeMilestonePhoto(
      base64List[0],
      prevPresent,
      Number(currentDay)
    );

    await userRef.set(
      {
        improvementMetric,
        milestonePhotos: admin.firestore.FieldValue.arrayUnion({
          day: Number(currentDay),
          imageUrls,
          improvementMetric,
          uploadedAt: Date.now(),
        }),
      },
      { merge: true }
    );

    res.json({ success: true, imageUrls, improvementMetric });
  } catch (error) {
    console.error("Failed uploading photos:", error);
    res.status(500).json({ error: "Failed uploading photos." });
  }
});

module.exports = router;
