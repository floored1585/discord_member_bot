const fs = require("fs");
const csv = require("fast-csv");
const fuzz = require("fuzzball");
const config = require("./config");

// Load whitelist from CSV
const loadWhitelist = () => {
    return new Promise((resolve, reject) => {
        let whitelist = [];
        fs.createReadStream(config.whitelistFile)
            .pipe(csv.parse({ headers: false }))
            .on("data", (row) => {
                let name = row[0]?.trim();
                let rank = row[1]?.trim(); // Guild Rank
                if (name) whitelist.push({ name, rank });
            })
            .on("end", () => resolve(whitelist))
            .on("error", reject);
    });
};

// Validate members against the whitelist
const validateUser = async (guild, user, username) => {
    let whitelist = await loadWhitelist();
    let bestMatch = fuzz.extract(username, whitelist.map(w => w.name), { scorer: fuzz.ratio, limit: 1 });

    if (bestMatch.length && bestMatch[0][1] >= config.matchThreshold) {
        let matchedUser = whitelist.find(w => w.name === bestMatch[0][0]);
        return { isWhitelisted: true, rank: matchedUser.rank };
    } else {
        return { isWhitelisted: false };
    }
};

module.exports = { validateUser, loadWhitelist };

