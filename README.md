# Live Football Scoreboard for OBS

A fully customizable, web-based live scoreboard system designed for football (soccer) broadcasts. It provides a simple control panel to manage scores, team details, and visuals in real-time, with a separate, clean overlay perfect for use in streaming software like OBS.

![Scoreboard Preview](https://user-images.githubusercontent.com/10240009/195843201-1a2b3c4d-8c5e-4b6f-9a7d-5e6f7a8b9c0d.png) 
*(Note: This is a placeholder image. You can replace it with a screenshot of your actual scoreboard.)*

## ✨ Features

- **Real-Time Updates**: Instantly change scores, team names, and other text fields.
- **Separate Control & Display**: Manage the game from a private `control.html` page while your audience sees the clean `scoreboard.html` overlay.
- **Full Visual Customization**:
    - Change colors for the main background, text, element boxes, and row containers.
    - Adjust the main background's opacity, perfect for chroma keying in OBS.
- **Complete Timer Control**: Start, stop, reset, and set a custom initial time for the match clock.
- **Persistent State**: All your settings and scores are saved in the browser's `localStorage`, so the state persists even if you close the pages.
- **Easy OBS Integration**: A "Copy OBS Link" button provides the exact URL needed for a Browser Source in OBS.
- **AI-Powered Commentary (Experimental)**: A feature to generate a high-energy headline for the event using the Gemini API.
- **Responsive Design**: The control panel is designed to be usable on both desktop and mobile devices.
- **Zero Dependencies**: Runs entirely in the browser with HTML, CSS (Tailwind CDN), and vanilla JavaScript. No server needed.

## 📂 File Structure

The project is split into key files for modularity and ease of use:

- `index.html`: The main landing page that directs users to the control panel or the live scoreboard view.
- `control.html`: The administrative dashboard. This is where you control every aspect of the scoreboard.
- `scoreboard.html`: The clean display overlay. This is the page you will add as a Browser Source in OBS.

## 🚀 How to Use

This system is designed to be run locally. No web server is required.

### 1. Initial Setup

1.  Download or clone the repository to your local machine.
2.  Open the `index.html` file in your web browser. This page provides easy access to the other components.

### 2. Running a Live Broadcast

1.  **Open the Control Panel**: From `index.html`, click **"Open Control Panel"**. This will open `control.html` in a new tab. This is your command center.
2.  **Get the OBS Link**: In the control panel, scroll down to "Broadcast Tools" and click the **"Copy OBS Overlay Link"** button. This copies the correct path to `scoreboard.html`.
3.  **Add to OBS**:
    - In OBS Studio, add a new **"Browser"** source to your scene.
    - Paste the copied link into the **URL** field.
    - Set the **Width** and **Height** to match your broadcast resolution (e.g., `1920` width, `1080` height).
    - Click **OK**.
4.  **Go Live!**:
    - Use the control panel tab to update team names, scores, and the timer.
    - The changes will appear instantly in your OBS Browser Source.

### Customization Tips

- **Chroma Keying**: To make the scoreboard background transparent in OBS, you can either:
    - Use the "Background Opacity" slider in the control panel and set it to `0`.
    - Or, set the background to a solid color (like bright green) and apply a "Chroma Key" filter to the Browser Source in OBS.
- **AI Commentary**: To use the AI commentary feature, you must obtain a valid API key from Google AI Studio and insert it into the `apiKey` constant within the `generateCommentary` function in `control.html`.

## 🛠️ Technologies Used

- **HTML5**: For the structure of the pages.
- **Tailwind CSS**: For rapid, utility-first styling.
- **Vanilla JavaScript**: For all the interactive logic, state management, and DOM manipulation.
- **Browser `localStorage` API**: To persist the scoreboard's state and synchronize data between the control panel and the display overlay.

## 👤 Author

This project was designed and developed by **Howlader Mehedi Hasan**.

- **Portfolio**: howlader-mehedi-hasan.github.io/portfoleo/

---

*This README was generated based on the project's file structure and functionality.*