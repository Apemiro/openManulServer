# Git Beginner's Guide

A step-by-step README for people who have **never used Git or GitHub** before. Follow it to download the Python code and run it on your own computer.

---

## 1. A Few Terms First

| Term | Plain meaning |
|---|---|
| **Python** | The programming language runtime this project needs. Install it first. |
| **Git** | A tool for downloading and managing code versions from the internet. |
| **GitHub** | A website that hosts code repositories (like a "cloud drive" for code). |
| **Repository (repo)** | A project's collection of code; on GitHub it's just a web page. |

> This project needs **two repositories** placed in the **same folder**:
> - `openManul` — the data repository
> - `openManulServer` — the server code (this README's project)

If you just want to download and run **openManul** on yourr device, **python** is the only something you have to know and use. 

If you also want to edit and make contribution in openManul and/or openManulServer (first of all, thank you), you also need to know how git work and how to push code to github. 

---

## 2. Install Python 3

1. Go to <https://www.python.org/downloads/>.
2. Download and install **Python 3.x** (on Windows, be sure to check **Add Python to PATH** during installation. other settings follow the recommanded).
3. Verify: open a terminal (on Windows use **Command Prompt** or **PowerShell**; on macOS/Linux use **Terminal**) and run:

```shell
python3 --version
```

If you see something like `Python 3.11.x`, you're good.
(On Windows, if `python3` doesn't work, try `python --version`.)

4. Install Dependencies
**openManul** uses YAML to describe structural data. You needs a Python package called `pyyaml` to read it. Install it before running the server:

Type the command below in your terminal (on Windows use **Command Prompt** or **PowerShell**; on macOS/Linux use **Terminal**):

```shell
python -m pip install pyyaml
```

5. Download the Code (no Git required)

If you only want to run this project, you don't need Git at all — just grab the ZIP files.

Pick a folder to hold your code, e.g. `D:\myOpenManul` (Windows) or `~/myOpenManul` (macOS/Linux).

Open https://github.com/Archmanoelogy/openManul, click the green Code button → Download ZIP, and extract it into your projects folder so you get an openManul folder.

Open https://github.com/Archmanoelogy/openManulServer, download the ZIP the same way and extract it to get an openManulServer folder.

Make sure both folders are inside the same parent folder:

```text
myOpenManul/
├── openManul/
└── openManulServer/
```

Key point: both folders must sit side by side (i.e. `openManul` and `openManulServer` are sibling folders). The server looks for the data in the sibling openManul folder.

GitHub Download the zip file with the ending `-master`. Make sure this suffix is deleted.

6. Run the Server

Open a terminal and go into the server code directory:

```shell
cd openManulServer/src/python-server
```

If you extracted to a custom path, first cd to where openManulServer lives, then into src/python-server.

Start the server:

```shell
python3 -m server
```

(On Windows, if `python3` isn't available, use `python -m server` instead.)

Once you see the server startup logs, do not close this terminal window (closing it stops the server).

Now your can view the data on your browser:

```
http://127.0.0.1:8080/
```

You can also edit your own version on your device. When finishing editing YAML files in **openManul**, restart the server. If data is format valid, you can see the server run well. 

---

## 3. Install Git

If you want to commit your edition, you need to install git and know how to use it.

1. Go to <https://git-scm.com/downloads>, download the installer for your OS, and install it.
2. Verify:

```shell
git --version
```

Seeing a version number means it's installed.

---

## 4. Download the Code

As above, pick a folder to hold your code, e.g. `D:\myOpenManul` (Windows) or `~/myOpenManul` (macOS/Linux). **IF YOU ALREADY EDITED YOUR DATA ON THIS PATH, MAKE A BACKUP OR CHOOCE ANOTHER PATH TO PREVENT GIT OVERWRITWING.**

Open a terminal and go into the server code directory (e.g. on windows):

```shell
cd "D:\myOpenManul"
```

Then clone both repositories:

```shell
git clone https://github.com/Archmanoelogy/openManul.git
git clone https://github.com/Archmanoelogy/openManulServer.git
```

When done, the folder structure should look like this:

```
myOpenManul/
├── openManul/
└── openManulServer/
```

> Key point: **both folders must sit side by side** (i.e. `openManul` and `openManulServer` are sibling folders).

## 5. Run the Server and Visit on Browser

1. Open a terminal and go into the server code directory:

```shell
cd openManulServer/src/python-server
```

> If you used a custom path, first `cd` to where `openManulServer` lives, then into `src/python-server`.

2. Start the server:

```shell
python3 -m server
```

(On Windows, if `python3` isn't available, use `python -m server` instead.)

3. Once you see the server startup logs, **do not close this terminal window** (closing it stops the server).

4. Open your browser and visit:

```
http://127.0.0.1:8080/
```

> `127.0.0.1` means "this machine" — only you can access it. To let others access it, you'll need to configure a domain/server.

---

## 8. Troubleshooting

| Problem | Fix |
|---|---|
| `python3: command not found` | Try `python` instead; or reinstall Python and check "Add to PATH". |
| `No module named server` | Make sure your current directory is `openManulServer/src/python-server`. |
| Server can't find the `openManul` data | Make sure `openManul` and `openManulServer` are in the same parent folder. |
| Port 8080 is already in use | Stop whatever is using port 8080, or change the port in the server config. |
| Browser can't open the page | Make sure the server is still running in the terminal, and the URL is `http://127.0.0.1:8080/` (note: `http`, not `https`). |

