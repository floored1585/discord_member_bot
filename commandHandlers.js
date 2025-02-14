const { loadWhitelist, validateUser } = require("./membershipValidator");
const config = require("./config");

async function validateAllUsers(interaction) {
    await interaction.deferReply({ ephemeral: true }); // ✅ Extend response time

    const guild = interaction.guild;
    const members = await guild.members.fetch();
    let whitelist = await loadWhitelist();

    let movedToGuest = 0;
    let validated = 0;
    let skipped = 0;

    console.log(`🔍 Member audit started by ${interaction.user.tag}...`);

    const memberList = [...members.values()];
    const batchSize = 25;
    const delayBetweenBatches = 2000;

    for (let i = 0; i < memberList.length; i += batchSize) {
        const batch = memberList.slice(i, i + batchSize);
        console.log(`🚀 Processing batch ${Math.ceil(i / batchSize) + 1} (${batch.length} members)...`);

        await Promise.all(batch.map(async (member) => {
            const username = member.nickname || member.user.username;

            if (member.user.bot) {
                console.log(`🤖 Skipping bot: ${username}`);
                skipped++;
                return;
            }

            if (member.permissions.has("Administrator")) {
                console.log(`🛡️ Skipping admin: ${username}`);
                skipped++;
                return;
            }

            const { isWhitelisted, rank } = await validateUser(guild, member, username);

            if (isWhitelisted) {
                const memberRole = guild.roles.cache.find(r => r.name === config.memberRoleName);
                try {
                    await member.roles.add(memberRole);
                    console.log(`✅ Verified & added 'Members' role to: ${username}`);

                    if (rank === "Raider") {
                        const raiderRole = guild.roles.cache.find(r => r.name === config.raiderRoleName);
                        await member.roles.add(raiderRole);
                        console.log(`🏹 Also added 'Raiders' role to: ${username}`);
                    }
                    validated++;
                } catch (error) {
                    console.error(`❌ Failed to assign roles to ${username}:`, error);
                }
            } else {
                const guestRole = guild.roles.cache.find(r => r.name === config.guestRoleName);
                try {
                    await member.roles.set([guestRole]); // ✅ Remove all other roles
                    console.log(`🚪 Moved to 'Guest': ${username} (All other roles removed)`);
                    movedToGuest++;
                } catch (error) {
                    console.error(`❌ Failed to move ${username} to 'Guest':`, error);
                }
            }
        }));

        console.log(`⏳ Waiting ${delayBetweenBatches / 1000} seconds before next batch...`);
        await new Promise(resolve => setTimeout(resolve, delayBetweenBatches));
    }

    console.log("✅ Validation complete!");

    // ✅ Fetch the member-access channel and send the results
    const accessChannel = await guild.channels.fetch(config.memberAccessChannelId);
    await accessChannel.send(`🔎 **Member Audit Triggered by <@${interaction.user.id}>**\n\n**Results:**\n✅ ${validated} members verified.\n🚪 ${movedToGuest} guests.\n🤖 ${skipped} bots/admins skipped.`);

    await interaction.deleteReply();
}

module.exports = { validateAllUsers };

