# Discovery Plan: Benito Cereno, Read Twice

**Date**: 2026-12-24
**Product stage**: New
**Purpose**: A project made for the love of it. No revenue or growth goal.
**Discovery question**: Can a page give a reader the second reading of *Benito Cereno* without spoiling the first?

## How we got here

The first idea was a map of the *Pequod*'s voyage. [Moby-Dick Explorer](https://github.com/skyeuldrich/moby-dick-explorer) already draws that route, and does it well, so the map was dropped. Ten more Melville ideas were compared. This one was chosen because it is short enough to finish and the story supplies much of its own answer key.

## The idea

Captain Delano spends a day aboard the *San Dominick*, sees dozens of odd things, and explains each one away. Near the end, a court deposition says what was really happening.

- **First watch**: the story as printed, with nothing marked.
- **Second watch**: the same page with the disguise off. Choose an odd moment to see what Delano saw, what he told himself, and what was so, each in the book's own words.

## What already exists

| Project | What it does | What it leaves open |
|---|---|---|
| [Melville Electronic Library](https://melville.electroniclibrary.org/benito-cereno) | Plans to link the story to its 1817 source, Amasa Delano's *Narrative* | Linking the story to itself |
| Study guides | List some of the foreshadowing in prose | Reading it in place |

This was a search of the web and GitHub, not of the scholarship.

## Critical assumptions

| # | Assumption | Impact | Uncertainty | Result |
|---|---|---|---|---|
| A1 | Enough clues have an answer in the book itself | High | High | Checked by reading: see `data/readings.yaml` |
| A2 | The second watch deepens the story instead of explaining it away | High | High | For a reader to judge |
| A3 | A first-time reader is not spoiled by accident | High | Medium | First watch is the default, and the second says what it gives away |
| A4 | The deposition can be used without treating it as the whole truth | High | Medium | Every answer names its witness, and the page says who was never heard |

## Rules for a reading

- **Stated**: the book itself connects the moment to its explanation.
- **Inferred**: the book gives the facts, but the reader has to join them.
- Every reading quotes both places. If there is nothing to quote, there is no reading.
- The notes don't repeat the story's words for the people on board, and don't call the revolt a crime.

## Decision framework

- **The second watch shows you something new** → publish it.
- **It feels like a crib sheet** → keep only the stated readings.

## First release

**In**: the whole story, both watches, the readings, and a ship's log that lists them.

**Out**: the comparison with Delano's *Narrative*, accounts, and any backend.

## Text

*Benito Cereno* appeared in 1855 and in *The Piazza Tales* in 1856. Melville died in 1891. The text comes from [Project Gutenberg #15859](https://www.gutenberg.org/ebooks/15859).
