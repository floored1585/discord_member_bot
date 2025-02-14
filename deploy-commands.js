require("dotenv").config();
const { REST, Routes, SlashCommandBuilder } = require("discord.js");
const config = require("./config");

const CLIENT_ID = process.env.CLIENT_ID;
if (!CLIENT_ID) {
    console.error("❌ CLIENT_ID is missing from .env!");
    process.exit(1);
}

const commands = [
    new SlashCommandBuilder()
        .setName("validate_all")
        .setDescription("Validate all users against the whitelist and update roles")
        .setDefaultMemberPermissions(0) // Admin-only
        .toJSON(),
];

const rest = new REST({ version: "10" }).setToken(process.env.TOKEN);

(async () => {
    try {
        console.log("🔄 Registering slash commands...");
        await rest.put(
            Routes.applicationGuildCommands(CLIENT_ID, config.guildId), // ✅ Fix here
            { body: commands }
        );
        console.log("✅ Slash commands registered successfully!");
    } catch (error) {
        console.error("❌ Failed to register slash commands:", error);
    }
})();

