import express from "express";
import axios from "axios";
import * as cheerio from "cheerio";
import cors from "cors";

const app = express();
app.use(cors());

// ===== FUNCTION: AUTO DETECT RESULT MONTH & YEAR =====
function getResultPath() {
  const now = new Date();
  const month = now.getMonth() + 1;   // Jan = 1, Feb = 2...
  const year = now.getFullYear();

  let resultMonth;
  let resultYear;

  if (month < 4) {
    // Before April → results belong to LAST YEAR April
    resultMonth = "april";
    resultYear = year - 1;
  } else if (month >= 4 && month < 11) {
    // April to October → APR results of THIS YEAR
    resultMonth = "april";
    resultYear = year;
  } else {
    // November & December → NOV results of THIS YEAR
    resultMonth = "nov";
    resultYear = year;
  }

  return `${resultMonth}${resultYear}`;
}

// ===== MAIN API =====
app.get("/result", async (req, res) => {
  const regno = req.query.regno;

  if (!regno) {
    return res.status(400).json({ error: "Missing regno parameter" });
  }

  try {
    const path = getResultPath();  // ← AUTO month + year

    const url = `http://results.worldcolleges.info/gncresults/${path}/display.php?regno=${regno}`;

    console.log("Fetching from:", url);

    const response = await axios.get(url, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
        "Referer": "http://results.worldcolleges.info/",
        "Connection": "keep-alive"
      },
      maxRedirects: 5,
      decompress: true,
      timeout: 10000
    });

    const html = response.data;
    const $ = cheerio.load(html);

    // ===== BASIC INFO =====
    const basicTable = $("table.result_table").first();
    const name = basicTable.find("tr").eq(0).find("td").eq(1).text().trim();
    const registerNumber = basicTable.find("tr").eq(1).find("td").eq(1).text().trim();

    // ===== SUBJECTS =====
    const subjectTable = $("table.result_table").eq(1);
    const subjects = [];

    subjectTable.find("tr").slice(1).each((i, row) => {
      const tds = $(row).find("td");

      subjects.push({
        code: $(tds[0]).text().trim(),
        ca: Number($(tds[1]).text().trim() || 0),
        se: Number($(tds[2]).text().trim() || 0),
        total: Number($(tds[3]).text().trim() || 0),
        result: $(tds[4]).text().trim()
      });
    });

    return res.json({
      success: true,
      urlUsed: url,
      name,
      registerNumber,
      subjects
    });

  } catch (error) {
    return res.status(500).json({
      error: "Failed to fetch or parse result",
      details: error.message
    });
  }
});

app.listen(3000, () => {
  console.log("GNC Result API running on port 3000");
});
