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
                let className = row[2]?.trim(); // Character Class
                if (name && className) whitelist.push({ name, rank, className });
            })
            .on("end", () => resolve(whitelist))
            .on("error", reject);
    });
};

// Validate members against the whitelist with partial match support
const validateUser = async (guild, user, username) => {
    let whitelist = await loadWhitelist();
    let usernameLower = username.toLowerCase();

    // Look for a whitelist entry that is a substring of the Discord name
    let matchedUser = whitelist.find(w => {
        return usernameLower.includes(w.name.toLowerCase());
    });

    if (matchedUser) {
        return { isWhitelisted: true, rank: matchedUser.rank, className: matchedUser.className };
    } else {
        return { isWhitelisted: false };
    }
};

module.exports = { validateUser, loadWhitelist };

