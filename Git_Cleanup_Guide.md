# Git Secret Cleanup Guide for SkillTrix

You are currently tracking sensitive files in git. Even though we just added them to `.gitignore`, Git will continue to track them until we explicitly tell it to stop.

> **Warning:** Running these commands will NOT delete the files from your local computer, but it WILL delete them from your Git repository so they stop tracking and stop being pushed to GitHub.

Open your terminal, navigate to the **root** of your `skilltrix` project, and run the following commands exactly in order:

### 1. Stop tracking the `.env` file
```bash
git rm --cached edtech-platform/backend/.env
```

### 2. Stop tracking the `serviceAccountKey.json` file
```bash
git rm --cached edtech-platform/backend/serviceAccountKey.json
```

*(Note: Adjust the paths above if your `serviceAccountKey.json` or `.env` is located somewhere else in the directory structure. `git rm --cached` followed by the path is the command.)*

### 3. Clear node_modules and DS_Store (just in case they were tracked)
```bash
git rm -r --cached edtech-platform/backend/node_modules/
git rm --cached .DS_Store
```
*(It is okay if these commands output "fatal: pathspec did not match any files" - that just means they weren't being tracked yet).*

### 4. Add the changes and the new security files
```bash
git add .
```

### 5. Commit the removal
```bash
git commit -m "chore: remove sensitive files from tracking and add .gitignore"
```

### 6. Push safely to GitHub
```bash
git push
```

---

## What did we accomplish?
1. **`.gitignore`**: We created a robust ignore file that tells Git to pretend `.env` and `serviceAccountKey.json` don't exist.
2. **`.env.example`**: We provided a safe template. When other developers clone your repo, they know what variables to set without seeing your actual keys.
3. **`git rm --cached`**: This surgically removed the sensitive history from Git's brain while keeping the files safe on your hard drive so your app continues to run perfectly locally.
