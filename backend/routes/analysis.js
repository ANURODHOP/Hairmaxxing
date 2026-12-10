const express = require("express");
const verifyToken = require("../middleware/auth");
const { db, admin } = require("../services/firebase");
const { analyzeHairImages } = require("../services/hairModel");

const router = express.Router();

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

function adjustScores(data) {
  for (let key in data.Present) {
    let score = Number(data.Present[key]) || 5;
    data.Present[key] = Math.round(Math.min(Math.max(score, 3), 7) * 10) / 10;
  }
  for (let key in data.Future) {
    let base = Number(data.Present[key]) || 5;
    let score = Number(data.Future[key]) || base + 1;
    data.Future[key] = Math.round(Math.min(Math.max(score, Math.min(base + 1, 9)), 9) * 10) / 10;
  }
  return data;
}

function generateGraph(base, future) {
  return Array.from({ length: 12 }, (_, i) => {
    const progress = i / 11;
    const eased = 1 - Math.pow(1 - progress, 2);
    return Math.round((base + (future - base) * eased) * 10) / 10;
  });
}

router.post("/analyze-hair", verifyToken, async (req, res) => {
  try {
    const userId = req.user.uid;
    const { frontImage, sideImage, topImage } = req.body;

    if (!frontImage || !sideImage || !topImage) {
      return res.status(400).json({ error: "All 3 images required." });
    }

    const userRef = db.collection("users").doc(userId);
    const userDoc = await userRef.get();

    if (userDoc.exists && userDoc.data().lastAnalyzedAt) {
      const last = userDoc.data().lastAnalyzedAt.toMillis();
      if (Date.now() - last < SEVEN_DAYS_MS) {
        return res.status(429).json({
          error: "Please wait 7 days before next analysis (7-day limit).",
        });
      }
    }

    const rawResult = await analyzeHairImages({
      frontImage,
      sideImage,
      topImage,
    });

    const jsonData = adjustScores({
      Present: { ...rawResult.Present },
      Future: { ...rawResult.Future },
    });

    const base = jsonData.Present["Overall Hair"];
    const future = jsonData.Future["Overall Hair"];
    const graph = generateGraph(base, future);

    await userRef.set(
      {
        lastAnalyzedAt: admin.firestore.FieldValue.serverTimestamp(),
        presentData: jsonData.Present,
        futureData: jsonData.Future,
        graphData: graph,
        analysisModel: rawResult.modelName,
      },
      { merge: true }
    );

    res.json({
      success: true,
      model: rawResult.modelName,
      data: {
        present: jsonData.Present,
        future: jsonData.Future,
        graph,
      },
    });
  } catch (error) {
    console.error("Hair analysis failed:", error);
    res.status(500).json({ error: "Hair analysis failed." });
  }
});

router.post("/weekly-snapshot", verifyToken, async (req, res) => {
  try {
    const userId = req.user.uid;
    const weekEndDay = Number(req.body?.weekEndDay) || 7;
    const weekStartDay = Math.max(1, weekEndDay - 6);

    const userRef = db.collection("users").doc(userId);
    const userDoc = await userRef.get();
    const userData = userDoc.exists ? userDoc.data() : {};

    const progressSnap = await userRef.collection("dailyProgress").get();
    let completedDays = 0;
    let totalTasksDone = 0;

    progressSnap.forEach((docSnap) => {
      const d = docSnap.data();
      const dayNum = Number(d.dayNumber || docSnap.id);
      if (dayNum >= weekStartDay && dayNum <= weekEndDay) {
        const tasks = d.tasks || {};
        const doneCount = Object.values(tasks).filter(Boolean).length;
        totalTasksDone += doneCount;
        if (d.completedAt || doneCount >= 4) {
          completedDays++;
        }
      }
    });

    const present = userData.presentData || {};
    const future = userData.futureData || {};
    const overallNow = typeof present["Overall Hair"] === "number" ? present["Overall Hair"] : 5.2;
    const overallGoal = typeof future["Overall Hair"] === "number" ? future["Overall Hair"] : 7.8;
    const consistencyPct = Math.round((completedDays / 7) * 100);

    const snapshotText = [
      "### 🪞 THIS WEEK'S HAIR SNAPSHOT",
      `Week ending Day ${weekEndDay} complete — you logged ${completedDays}/7 full routine days (${consistencyPct}% consistency) with ${totalTasksDone} total protocol tasks checked off.`,
      "",
      "### 📋 YOUR WEEK IN REVIEW",
      `- Completed ${completedDays} out of 7 days between Day ${weekStartDay} and Day ${weekEndDay}`,
      `- Logged ${totalTasksDone} scalp, nutrition, and topical care actions`,
      `- Baseline Overall Hair: ${overallNow.toFixed(1)}/10 -> Projected Peak: ${overallGoal.toFixed(1)}/10`,
      "",
      "### 🔗 WHAT THIS WEEK BUILT",
      "Consistent scalp massage, hydration, and topical adherence support microcirculation and reduce daily shedding volatility across the anagen phase.",
      "",
      "### 💡 YOUR CURRENT POTENTIAL",
      `Staying steady keeps you on track toward your ${overallGoal.toFixed(1)}/10 projected hair score (+${(overallGoal - overallNow).toFixed(1)} potential gain).`,
      "",
      "### 🌟 MOTIVATION MOMENT",
      "Hair follicle cycles respond to weeks of quiet consistency — every completed check-in compounds your baseline.",
      "",
      "### 🌱 ONE OPTIMISTIC CLOSING LINE",
      `Keep showing up for Day ${weekEndDay + 1} — your healthiest hair growth weeks are still ahead.`,
    ].join("\n");

    await userRef
      .collection("weeklySnapshots")
      .doc(`week_${weekEndDay}`)
      .set(
        {
          weekEndDay,
          snapshotText,
          generatedBy: "HairMaxxing-LocalNet-v1",
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        },
        { merge: true }
      );

    res.json({ success: true, text: snapshotText });
  } catch (error) {
    console.error("Weekly snapshot generation failed:", error);
    res.status(500).json({ error: "Failed to generate weekly snapshot." });
  }
});

module.exports = router;
