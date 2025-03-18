const { ActionRowBuilder, ButtonBuilder, ButtonStyle, ModalBuilder, TextInputBuilder, TextInputStyle } = require("discord.js");
const { validateUser } = require("./membershipValidator");
const config = require("./config");

async function sendWelcomeMessage(client) {
    const channel = await client.channels.fetch(config.welcomeChannelId);
    if (!channel) return console.error("❌ Welcome channel not found!");

    // ✅ Fetch recent messages in the channel
    const messages = await channel.messages.fetch({ limit: 10 }); // Adjust limit if needed
    const botMessage = messages.find(msg => msg.author.id === client.user.id && msg.components.length > 0);

    // ✅ Create the button
    const requestAccessButton = new ButtonBuilder()
        .setCustomId("request_access")
        .setLabel("Request Access")
        .setStyle(ButtonStyle.Primary);

    const newMessageContent = "**Welcome to the Horde's Finest Discord!**\n\nIf you are a new guild member (or lost access due to death or name change), click the button below to (re)set your server nickname and request full access.\n\u200B";

    if (botMessage) {
        // ✅ If the message exists, edit it instead of sending a new one
        await botMessage.edit({
            content: newMessageContent,
            components: [new ActionRowBuilder().addComponents(requestAccessButton)],
        });

        console.log("🔄 Welcome message updated successfully.");
    } else {
        // ✅ If no message exists, send a new one
        await channel.send({
            content: newMessageContent,
            components: [new ActionRowBuilder().addComponents(requestAccessButton)],
        });

        console.log("✅ Sent new welcome message with button.");
    }
}

async function handleButtonInteraction(interaction) {
    if (interaction.customId === "request_access") {
        const modal = new ModalBuilder()
            .setCustomId("access_request")
            .setTitle("Request Access");

        const usernameInput = new TextInputBuilder()
            .setCustomId("username")
            .setLabel("Enter your in-guild character name")
            .setStyle(TextInputStyle.Short);

        modal.addComponents(new ActionRowBuilder().addComponents(usernameInput));
        await interaction.showModal(modal);
    }
}

async function handleModalSubmit(interaction) {
    if (interaction.customId === "access_request") {
        const username = interaction.fields.getTextInputValue("username"); // Get in-game name
        const guild = interaction.guild;
        const member = interaction.member;

        // Always update nickname, even if not whitelisted
        try {
            await member.setNickname(username);
            console.log(`Changed nickname for ${member.user.tag} to "${username}"`);
        } catch (error) {
            console.error(`Failed to change nickname for ${member.user.tag}:`, error);
        }

        // Check if user is whitelisted
        const { isWhitelisted, rank } = await validateUser(guild, member, username);

        if (isWhitelisted) {
            const memberRole = guild.roles.cache.find(r => r.name === config.memberRoleName);
            await member.roles.add(memberRole);

            if (rank === "Raider") {
                const raiderRole = guild.roles.cache.find(r => r.name === config.raiderRoleName);
                await member.roles.add(raiderRole);
            }

            // ✅ Mention user + Show Discord Username in #member-access
            const accessChannel = await guild.channels.fetch(config.memberAccessChannelId);
            await accessChannel.send(`New discord user <@${member.id}> (**${member.user.username}**) has been found in the guild and granted access.`);

            await interaction.reply({ content: "✅ You have been verified and granted access!", ephemeral: true });

        } else {
            const accessChannel = await guild.channels.fetch(config.memberAccessChannelId);

            // ✅ Create "Authorize Temporarily" Button
            const authorizeButton = new ButtonBuilder()
                .setCustomId(`authorize_${member.id}`) // Unique ID for interaction
                .setLabel("Authorize Temporarily")
                .setStyle(ButtonStyle.Success);

            // ✅ Create "Ignore Request" Button
            const ignoreButton = new ButtonBuilder()
                .setCustomId(`ignore_${member.id}`)
                .setLabel("Ignore Request")
                .setStyle(ButtonStyle.Danger);

            // Send the admin message with both buttons
            const requestMessage = await accessChannel.send({
                content: `New discord user <@${member.id}> (**${member.user.username}**) has requested access but was not found in the latest guild data. Officers, if this person is legit (a new guild member), click the button below to authorize them, or if you know they should not be granted access, click ignore.`,
                components: [new ActionRowBuilder().addComponents(authorizeButton, ignoreButton)]
            });

            await interaction.reply({ content: "Your request has been submitted for officer approval.", ephemeral: true });
        }
    }
}

module.exports = { sendWelcomeMessage, handleButtonInteraction, handleModalSubmit };

