# How to work in this repository

These rules are for every AI agent, in every chat. The user's latest message wins over this file.

## 1. Before anything: get up to date

Each time the user asks for something, look quickly at the state of git before starting:

```shell
git fetch && git status -sb && git log --oneline -5 origin/master
```

Look at the open pull requests too (`gh pr list`). If something changed since the last time, or if there
are local changes you didn't make, say so and don't overwrite them.

Then read [`docs/index.md`](docs/index.md), and the files it lists for the subject.

## 2. Propose a plan, and wait for an OK

Always propose a plan first when:

- it is the start of a chat,
- it is a new feature or a new idea,
- the request isn't a short, direct order to act.

A short, direct order ("rename this button", "fix that typo") can be done right away. Sections 1, 4, 5
and 6 still apply.

The plan is concise and has only what is essential, in these sections:

1. **Plan**: what will be done.
2. **Branch**: the current branch when the work can reasonably go there: a follow-up fix, a small change
   or a small feature. It doesn't have to be a perfect match, only not incoherent. Otherwise, the name of
   the new branch.
3. **Files**: each file that will be touched, and briefly what changes in it.
4. **Things you didn't ask for**: every idea, change or limit you would otherwise have added without
   saying so, such as a timeout, a maximum, a default value or a new dependency. Leave this section out if
   there are none.
5. **Tests before pushing**: what will be run or checked.

Don't change any file before the user's OK. If the plan has to change along the way, say so.

## 3. After the OK: work where the user can see it

1. Switch to the branch in the user's own folder, not in a separate copy, so that they see the changes
   happen. If local changes are in the way, ask first.
2. Start the live server, if it isn't running yet, and give its link right away, before the work is
   finished: `npm run dev -- --host 127.0.0.1`, then <http://127.0.0.1:5173> (Vite prints another port if
   that one is taken). Link the page that changes, not only the home page. Never open this server to the
   network.
3. Do the work, then run the tests of the plan: the ones the change touches. GitHub runs all of them (see
   [`docs/testing.md`](docs/testing.md)). Whatever is new on the game's table gets `data-glide`, and every
   movement uses the speeds of `easing.ts` (see [`docs/new-look.md`](docs/new-look.md)).
4. **Always keep the tests up to date with the change**, in the same commit. Before every push, search
   the tests for everything the change touches: texts, labels, names, the order of lines, what a screen
   shows, for example with `grep -rn "the old text" tests src`. Update what expects the old version, add
   a test for what is new, and run the tests you touched. A pull request must never fail because a test
   still expects the old version.
5. Finish with a short summary: what changed, what was tested and the results, and what is left.

## 4. Commit and push: only with an OK

- Always propose the commit message, and wait for the user's OK before pushing.
- Never add a "Generated with Claude Code" footer, a "Co-Authored-By" line or any other mention of an AI,
  in commits or in pull requests.
- Keep the history clean: one commit per subject, rebase instead of merge commits.

## 5. Merge: only with an OK

- Offer to tell the user when the pull request is ready to merge: checks passed, nothing left to do.
- Then wait for their OK. Merging to `master` puts the change live.
- The user may say that you don't need to check with them. That counts for that piece of work only.

## 6. Write down what you learn

`docs/` holds what isn't obvious from the code: how something really behaves, a trap, a decision and its
reason.

- [`docs/index.md`](docs/index.md) lists every file and what it contains. Update it with every new file.
- Add to an existing file when the subject fits. Create a new one when it doesn't.
- Correct or delete what is no longer true.
- This repository is public: no secrets, no personal data, no game codes, and no security weakness that
  isn't fixed yet.
