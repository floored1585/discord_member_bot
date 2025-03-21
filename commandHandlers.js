const { loadWhitelist, validateUser } = require("./membershipValidator");
const config = require("./config");

const CLASS_NAMES = [
    "Hunter",
    "Warrior",
    "Mage",
    "Rogue",
    "Warlock",
    "Priest",
    "Druid",
    "Shaman",
    "Paladin"
];

async function validateAllUsers(interaction) {
    await interaction.deferReply({ ephemeral: true });

    const guild = interaction.guild;
    const members = await guild.members.fetch();

    console.log(`Member audit started by ${interaction.user.tag}...`);

    // 🔄 Pre-load static roles
    const memberRole = guild.roles.cache.find(r => r.name === config.memberRoleName);
    const raiderRole = guild.roles.cache.find(r => r.name === config.raiderRoleName);
    const guestRole = guild.roles.cache.find(r => r.name === config.guestRoleName);

    // 🔄 Pre-load class roles into a map
    const classRoles = {};
    for (const className of CLASS_NAMES) {
        const role = guild.roles.cache.find(r => r.name.toLowerCase() === `${className.toLowerCase()}s`);
        if (role) {
            classRoles[className] = role;
        } else {
            console.warn(`Missing role for class: ${className}s`);
        }
    }

    let movedToGuest = 0;
    let validated = 0;
    let skipped = 0;

    for (const member of members.values()) {
        const username = member.nickname || member.user.username;

        if (member.user.bot) {
            console.log(`Skipping bot: ${username}`);
            skipped++;
            continue;
        }

        if (member.permissions.has("Administrator")) {
            console.log(`Skipping admin: ${username}`);
            skipped++;
            continue;
        }

        const { isWhitelisted, rank, className } = await validateUser(guild, member, username);

        if (isWhitelisted) {
            try {
                await member.roles.add(memberRole);
                console.log(`Verified & added 'Members' role to: ${username}`);

                if (rank === "Raider") {
                    await member.roles.add(raiderRole);
                    console.log(`Also added 'Raiders' role to: ${username}`);
                }

                if (className && classRoles[className]) {
                    await member.roles.add(classRoles[className]);
                    console.log(`Added class role '${className}s' to: ${username}`);
                } else if (className) {
                    console.warn(`No role found for class '${className}s' for ${username}`);
                }

                validated++;
            } catch (error) {
                console.error(`Failed to assign roles to ${username}:`, error);
            }
        } else {
            try {
                await member.roles.set([guestRole]);
                console.log(`Moved to 'Guest': ${username} (All other roles removed)`);
                movedToGuest++;
            } catch (error) {
                console.error(`Failed to move ${username} to 'Guest':`, error);
            }
        }
    }

    console.log("Validation complete!");

    const accessChannel = await guild.channels.fetch(config.memberAccessChannelId);
    await accessChannel.send(`**Member Audit Triggered by <@${interaction.user.id}>**\n\n**Results:**\n${validated} members verified.\n${movedToGuest} guests.\n${skipped} bots/admins skipped.`);

    await interaction.deleteReply();
}

module.exports = { validateAllUsers };

