# Benito Cereno, read twice

Herman Melville's *Benito Cereno* hides its real story in plain sight. This is an edition to read twice.

- **The first watch** is the story as it was printed, with nothing pointed out.
- **The second watch** is the same words with 51 moments marked. **It gives away the ending.** Open a mark and you get what Captain Delano saw, how he took it, what was really happening, and whose word that rests on. Every answer is quoted from elsewhere in the story, and you can go and read it in its place.

![The bow of the San Dominick on a gray morning, something at the bow wrapped in canvas](docs/morning.png)

## Read it

**[Read it here](https://ufukisik16.github.io/benito-cereno-read-twice/)**, on a computer or a phone.

To build your own copy, you need Node 22.22 or later in the 22 line, 24.15 or later in the 24 line, or 26.

```sh
npm install
npm run build
```

Then open `dist/index.html`. It is one file, with the text, type and engravings inside it, so it needs no server and no connection.

`npm run dev` starts a local copy that updates as you edit. `npm test` runs the tests.

## The readings

They are in [`data/readings.yaml`](data/readings.yaml), and the notes at the top of that file explain each field. A reading is either *stated*, where the book itself joins the two passages, or *inferred*, where the reader has to. The page says which.

`npm run check` fails if any quotation isn't in the story exactly once, if a reading is out of order, or if it names the wrong witness. The build runs it first.

## The text

`npm run extract` takes the story from [Project Gutenberg's *The Piazza Tales*](https://www.gutenberg.org/ebooks/15859) and writes `data/story.json`. One slip in that transcription is corrected, "dark-lantern in had" to "in hand". The story was first printed in 1855; its language about race is of that time and is kept as printed. The hours in the margin are added.

## The engravings

`art/engrave.py` draws both plates and cuts them into lines. Run it after `npm install`, with [uv](https://docs.astral.sh/uv/):

```sh
uv run art/engrave.py
```

## Licenses

The code and engravings are under the [MIT License](LICENSE). The readings are under [CC BY 4.0](data/LICENSE). Melville's text is in the public domain. The typeface is Old Standard, under the SIL Open Font License.
