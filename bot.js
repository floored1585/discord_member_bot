#!/usr/bin/env node

require("dotenv").config();
const { Client, GatewayIntentBits, REST, Routes } = require("discord.js");
const { validateAllUsers } = require("./commandHandlers");
const { sendWelcomeMessage, handleButtonInteraction, handleModalSubmit } = require("./accessRequestHandler");
const config = require("./config");

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent
    ]
});

client.once("ready", async () => {
    console.log("✅ Bot is online as " + client.user.tag);
    await sendWelcomeMessage(client);
});

client.on("interactionCreate", async (interaction) => {
    if (interaction.isButton()) {
        // ✅ Handle "Request Access" Button Click
        if (interaction.customId === "request_access") {
            await handleButtonInteraction(interaction);
        }

        // ✅ Handle admin clicking "Authorize Temporarily"
        if (interaction.customId.startsWith("authorize_")) {
            const memberId = interaction.customId.split("_")[1]; // Extract member ID
            const guild = interaction.guild;
            const member = await guild.members.fetch(memberId);

            if (!member) {
                return interaction.reply({ content: "❌ User not found.", ephemeral: true });
            }

            const memberRole = guild.roles.cache.find(r => r.name === config.memberRoleName);
            if (!memberRole) {
                return interaction.reply({ content: "❌ 'Members' role not found.", ephemeral: true });
            }

            try {
                await member.roles.add(memberRole);

                // ✅ Confirm in #member-access
                const accessChannel = await guild.channels.fetch(config.memberAccessChannelId);
                await accessChannel.send(`✅ <@${member.id}> has been **temporarily authorized** by <@${interaction.user.id}>.`);

                // ✅ Delete the original request message
                await interaction.message.delete();
                await interaction.deferUpdate();
            } catch (error) {
                console.error(`❌ Failed to authorize ${member.user.tag}:`, error);
                await interaction.reply({ content: "❌ Failed to authorize the user.", ephemeral: true });
            }
        }

        // ✅ Handle "Ignore Request" Button Click
        if (interaction.customId.startsWith("ignore_")) {
            const memberId = interaction.customId.split("_")[1]; // Extract member ID
            const guild = interaction.guild;
            const member = await guild.members.fetch(memberId);

            if (!member) {
                return interaction.reply({ content: "❌ User not found.", ephemeral: true });
            }

            try {
                // ✅ Confirm in #member-access
                const accessChannel = await guild.channels.fetch(config.memberAccessChannelId);
                await accessChannel.send(`🚫 <@${member.id}>'s access request was **ignored** by <@${interaction.user.id}>.`);

                // ✅ Delete the original request message
                await interaction.message.delete();
                await interaction.deferUpdate();
            } catch (error) {
                console.error(`❌ Failed to ignore request for ${member.user.tag}:`, error);
                await interaction.reply({ content: "❌ Failed to ignore the request.", ephemeral: true });
            }
        }
    }

    if (interaction.isModalSubmit()) {
        await handleModalSubmit(interaction);
    }

    if (interaction.isCommand() && interaction.commandName === "validate_all") {
        await validateAllUsers(interaction);
    }
});

client.login(process.env.TOKEN);

