# Roblox-Russian-1-server-joining-and-more
Joining minimal players server, video game, servers+

# Roblox: Small Server + Tutorial

Userscript for Violentmonkey/Tampermonkey. Works on Roblox game pages.

## Features

• The "Join 1-player server" button looks for a server with 1 player, and if none is available, picks the server with the lowest player count.
• The "+" button expands a list of servers with the lowest player count (players, ping, FPS) and a "Join" button.
• Video tutorial block: the script searches YouTube for Game In Roblox "title", GPT-4o selects a suitable video based on the game description, and embeds the player below the buttons.
• Error handling: API rate limits (429), empty server lists, and network failures.

## Installation

1. Install Violentmonkey.
2. Click Install script.
3. Open any game page on roblox.com.

GPT-4o Setup (optional)

Click ⚙ in the tutorial block and paste your OpenAI API key.
• The key is stored only locally in Violentmonkey and is sent exclusively to api.openai.com.
• Requests are billed to your OpenAI account.
• Without a key, videos are selected using keywords (guide, tutorial, etc.).

## Limitations

• GPT evaluates only metadata (titles, channels, duration) and the game description, not the video content itself.
• YouTube search relies on parsing the search results page. If YouTube changes its layout, search may stop working.
• Some videos disable embedding. In that case, use the "Open on YouTube" link.

## Disclaimer

This project is unofficial and is not affiliated with Roblox Corporation, YouTube, or OpenAI.
The script uses the public servers API and the website's standard game launch mechanism. It does not bypass security or automate gameplay.

License

## MIT
