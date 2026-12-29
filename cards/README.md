# Tipsy Instagram cards

Made automatically by the "Update tips" workflow (scripts/igcards.mjs), 1080x1350 (4:5).

Each card is a PNG with a caption .txt of the same name:

- `YYYY-MM-DD-totd` – Tip of the day (appears once it has been posted on X)
- `YYYY-MM-DD-tips` – Today's top tips / acca (once posted on X)
- `YYYY-MM-DD-receipts` – results for that day's Tip of the day and acca; only made when at least one of them won (losses are shown on it too)
- `YYYY-MM-DD-record` – Monday's weekly record

A file is written once and not changed afterwards. Captions use the same text as the X post, with links replaced by "link in bio".
