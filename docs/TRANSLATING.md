# Languages

## Where each language stands

| Language | Checked by a native speaker |
| --- | --- |
| English (Australian spelling) | Yes, the author |
| Simplified Chinese | **No** |
| Traditional Chinese | **No** |
| Arabic | **No** |
| Nepali | **No** |
| Greek | **No** |
| Italian | **No** |

The six that aren't checked were drafted by machine. The page shows a notice in that language and in English until someone checks it. A wrong word in a crisis can do harm, so don't take the notice off early. Start with the topic names, the family violence topic, and the lines about leaving the site, danger and interpreters.

The staff pages are in English only.

## Checking a language

1. Open the language's file in `app/lang/` next to `en.js`. The left side is a name the software uses. The words between the quotation marks are what people read.
2. Correct the words. Leave anything in curly brackets, such as `{number}`. You can move it within the sentence.
3. For your own library, tick the language on `setup.html` under **Languages a native speaker has checked for you**.
4. To fix it for every library, change `checked: false` to `checked: true` in the file, correct the table above, and say in the pull request who checked it.

## Adding a language

You need a fluent speaker and a text editor. Machine translation is a start, not a finish.

1. Copy `app/lang/en.js` and name the copy after the language's code, such as `vi.js` for Vietnamese.
2. In the copy, change `App.languages['en']` to `App.languages['vi']`.
3. Set `name` to the language's own name, `english` to its English name, `tag` to its code, and `dir` to `rtl` if it is written right to left. Set `checked` to `false` until a native speaker has read it.
4. Translate the words between the quotation marks. The `find` list holds other words people search with, by topic. It never shows.
5. Counts come in forms such as `count_one` and `count_other`. Languages differ: Chinese only needs `_other`, while Arabic uses six. The tests name any that are missing.
6. Add the file to `index.html`, `setup.html` and `listings.html`, next to the other languages.
7. Run `npm test`.
8. Tick the language on `setup.html`, and add your own library's words and descriptions in it.

A listing with no description in someone's language shows in your main language. Names, addresses, opening hours and "How to get help" are written once, in the main language.
