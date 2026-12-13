# Hadex Desktop

A lightweight Windows desktop browser for the official ChatGPT website. This app does not use the OpenAI API and does not replace or modify the Hadex MCP server.

## Features

- Chrome-style tab strip across the top of the window.
- Open multiple independent ChatGPT tabs with the + button or Ctrl+T.
- Select tabs and close them with × or Ctrl+W.
- Switch tabs with Ctrl+Tab and Ctrl+Shift+Tab.
- Each tab has its own page state while sharing the same persistent ChatGPT sign-in session.

## Requirements

- Windows 10/11, 64-bit
- Node.js (for development/build only)

## Run in development

Open a terminal in this directory and run:

    npm install
    npm start

Sign in to your normal ChatGPT account inside the app. The login session is stored in Electron's persistent application profile and is reused across tabs and later launches.

## Build the Windows installer

    npm run dist:win -- --config.directories.output=dist-1.1.0

The installer is written to dist-1.1.0/Hadex-Desktop-Setup-1.1.0.exe. The separate output directory avoids conflicts with older unpacked build files in dist.

## Security and behavior notes

- ChatGPT tabs load from HTTPS URLs.
- Each remote tab uses the persistent persist:hadex-chatgpt session partition.
- Node integration is disabled; context isolation and Chromium sandboxing are enabled for both the local tab UI and remote pages.
- HTTPS links opened in a new window are opened as a new Hadex tab.
- The local tab interface communicates with the main process through a narrow preload bridge.
- ChatGPT availability, account features, and sign-in requirements are controlled by OpenAI.
- This is a website wrapper, not an official OpenAI desktop client.
