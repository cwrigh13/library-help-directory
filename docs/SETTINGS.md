# Settings

The easy way to change these is the form on `setup.html`. It explains each one, checks it, and saves `settings.js` for you. This page is for anyone reading or editing that file by hand. If the file has a mistake, `setup.html` lists it at the top.

Words in more than one language are written as `{ "en": "...", "ar": "..." }`. A language left out shows the first language in the list.

## Your library

| Setting | What goes in it | What it does |
| --- | --- | --- |
| `libraryName` | Words, by language | Library name. |
| `sample` | true or false | This is still a test. Show a banner saying everything is made up. Untick this when your own details are in and you are ready to go public. You will need an emergency number first. |
| `siteName` | Words, by language | Name of the page. Leave empty to use "Find a community service", already translated. |
| `intro` | Words, by language | Introduction. Leave empty to use the standard line, already translated. |
| `help` | Words, by language | Where people can ask for help or report a mistake. For example: Ask at any library desk, or call the library. |
| `logo` | Path in images/ | Logo file. Put the file in the images folder, then type its path, such as images/our-logo.svg. Leave empty for no logo. |
| `colour` | Colour, such as #0f4c5c | Main colour. Darkened automatically if white text on it would be hard to read. Starts as `#0f4c5c`. |
| `highlight` | Colour, such as #0f4c5c | Highlight colour. Starts as `#ff9b71`. |

## Languages

| Setting | What goes in it | What it does |
| --- | --- | --- |
| `languages` | List of codes | Languages to offer. People see their own language first if it is on this list and their phone is set to it. |
| `checkedLanguages` | List of codes | Languages a native speaker has checked for you. Until you tick a language here, the page says its translation has not been checked. |

## Urgent help

| Setting | What goes in it | What it does |
| --- | --- | --- |
| `emergencyNumber` | Text | Emergency number. Police, fire and ambulance in your country. Needed before you go public. |
| `interpreterNumber` | Text | Interpreter service number. Leave empty if there isn't one. |
| `helplines` | List | Crisis and help lines. Shown at the top of every page. Ring each number yourself before you publish it. |
| `helplines > name` | Words, by language | Name. |
| `helplines > number` | Text | Phone number. |
| `helplines > note` | Words, by language | What it is for, and when it is open. |
| `leaveLink` | https:// address | Where "Leave this site" goes. An ordinary page that gives nothing away, such as a weather or news site. Starts as `https://www.wikipedia.org/`. |

## Topics

| Setting | What goes in it | What it does |
| --- | --- | --- |
| `topics` | List | Topics. The topics here already have names in every language. Remove the ones you don't need, change the order, or add your own. |
| `topics > id` | Short code | Short code. Lower-case letters, numbers and hyphens. |
| `topics > name` | Words, by language | Name. Leave empty to use the name already translated for this short code. |
| `topics > safety` | true or false | People looking at this topic may be in danger at home. Show the safety panel. |

## Map

| Setting | What goes in it | What it does |
| --- | --- | --- |
| `map` | One of `osm`, `custom`, `none`, `sample` | Map background. Starts as `none`. |
| `centre` | [latitude, longitude] | Middle of your area. Latitude, a comma, then longitude. Or press the map. |
| `zoom` | Number from 3 to 18 | Zoom. 10 shows a large city, 13 a suburb or small town, 16 a few streets. Starts as `13`. |
| `radiusKm` | Number from 1 to 2000 | How far from the middle a pin should be, in kilometres. The listings page warns you about pins further away than this. They are usually mistakes. Starts as `30`. |
| `tiles` | https:// address with blanks: `{z}` `{x}` `{y}` | Map provider: picture address. Only for "Another map provider". It looks like https://maps.example.org/{z}/{x}/{y}.png |
| `tilesCredit` | Text | Map provider: credit line. |
| `tilesCreditLink` | https:// address | Map provider: link for the credit line. |
| `directions` | https:// address with blanks: `{address}` | Directions link. Opens only when someone presses Directions. Leave empty to hide the button. |

## Keeping listings current

| Setting | What goes in it | What it does |
| --- | --- | --- |
| `warnMonths` | Number from 1 to 60 | Months before a listing carries a warning. Starts as `12`. |
| `hideMonths` | Number from 2 to 120 | Months before a listing is hidden. Starts as `18`. |
| `dateOrder` | One of `dmy`, `mdy` | How dates are typed in your spreadsheet. Starts as `dmy`. |

## Somewhere else to look

| Setting | What goes in it | What it does |
| --- | --- | --- |
| `elsewhereName` | Text | Name of a larger directory. Your list will never have everything. Point people to a state or national directory at the bottom of the page. |
| `elsewhereLink` | https:// address | Its web address. |

## Topics that come with it

These short codes already have names in all seven languages: `food`, `housing`, `money`, `health`, `mental-health`, `violence`, `alcohol-drugs`, `legal`, `work`, `migrants`, `first-nations`, `families`, `young-people`, `older-people`, `disability`, `carers`, `lgbtiqa`, `transport`, `community`. Give a topic with any other short code a `name`.
