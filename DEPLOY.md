# Deploying `omie-404.github.io`

This project is zero-build HTML/CSS/JS—you can push it straight to GitHub Pages.

## 1. Create the Repository on GitHub
1. Log in to GitHub as **`omie-404`**.
2. Create a **new public repository** named exactly:
   `omie-404.github.io`
3. Do **not** initialize it with a README if pushing an existing folder, or overwrite after cloning.

## 2. Push This Folder
Run in your terminal inside this folder (`c:\DRIVE E\AwainProjects\SBTD`):

```bash
git init
git add index.html styles.css app.js contracts/ DEPLOY.md
git commit -m "feat: launch 404 Soulbound Glitch Lab"
git branch -M main
git remote add origin https://github.com/omie-404/omie-404.github.io.git
git push -u origin main
```

## 3. Enable GitHub Pages (usually automatic)
1. Go to `https://github.com/omie-404/omie-404.github.io/settings/pages`
2. Under **Build and deployment**, set **Source** to `Deploy from a branch`.
3. Select branch `main` and folder `/ (root)`, then click **Save**.
4. Wait ~1–2 minutes, then visit: **`https://omie-404.github.io`**

## 4. Preview Locally Anytime
You can double-click `index.html`, or run a local server:
```bash
python -m http.server 8080
```
Then open `http://localhost:8080`.

## 5. Testing the Starter Solidity Contract
1. Open [Remix IDE](https://remix.ethereum.org).
2. Copy the code from `contracts/Soulbound404AndFractions.sol`.
3. Compile with Solidity `^0.8.20`.
4. Deploy `SoulboundVisitorBadge` first, copy its deployed address, then deploy `SBTGatedFractionalVault` passing that address into the constructor!
