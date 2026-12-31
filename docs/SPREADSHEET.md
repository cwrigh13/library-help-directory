# The spreadsheet

You don't have to use one. The form on `listings.html` does the same job. A spreadsheet is quicker for a long list.

1. Open `listings.html` on your website and press **Save as a spreadsheet**. You get an Excel file with the right headings and your current listings, and a second sheet that explains them.
2. Change it in Excel, LibreOffice or Google Sheets. Add a row for a new service. Delete a row to remove one.
3. Press **Open a spreadsheet**. Before anything changes, it tells you what was added, removed and changed.
4. Fix what it lists, then press **Save listings file** and put `listings.js` on your website.

Excel Workbook (.xlsx) and CSV files both work. Prefer .xlsx: Excel damages some phone numbers when it saves CSV.

## Columns

The order doesn't matter. A listing shows only when it has a name, a topic, a phone, email, website or address, and a Last checked date.

| Column | What to put in it | Other headings that work |
| --- | --- | --- |
| Name (needed) | The name on the door | service, servicename, organisation, organization |
| Topics (needed) | One or more, with a semicolon between them | topic, category, categories, taxonomyterm |
| Description | One or two plain sentences on what they do |  |
| Phone |  | number, telephone, phonenumber |
| Other phone | A free call or after-hours number | phone2, mobile, afterhours |
| Email |  | emailaddress |
| Website |  | url, web, webaddress |
| Address | Street, suburb and postcode. Leave empty if people can't visit | address1, streetaddress, location |
| Map position | Latitude, a comma, then longitude | latlong, latlng, coordinates, pin |
| Opening hours | For example: Monday to Friday, 9 am to 4 pm | hours, schedule, openinghours |
| How to get help | For example: Drop in, or call first to book | applicationprocess, access, referral |
| Cost | Free, Low cost or Fees apply | fees, feesdescription |
| Who it is for | For example: People aged 12 to 25 | eligibility, eligibilitydescription, whoitsfor, whocanuseit |
| Languages spoken | Languages staff speak, with a semicolon between them | languages, language, servicelanguages |
| Interpreter | Yes if they can arrange one | interpretationservices, interpreters |
| Last checked (needed) | The day someone confirmed all of this | assureddate, datechecked, lastcheckeddate, checked |
| Checked by | Initials or a team, not a full name. Anyone can read this file | assureremail |
| Hidden | Yes to take it off the public page for now | hide, off |
| ID | Leave this alone. It is filled in for you | identifier |

Headings ignore capitals, spaces, hyphens and underscores, so `Address 1` and `address_1` are the same. For a description in another language, put the language in brackets: `Description (Arabic)`.

**Dates** can be typed as 3/11/2026, 3 November 2026 or 2026-11-03. Whether 3/11 means 3 November or March 11 is a setting on `setup.html`.

**Map position** is latitude, a comma, then longitude, such as `-0.012, 0.021`. Two columns called Latitude and Longitude also work. It is easier to press the map on `listings.html`.

## Human Services Data Specification

The [Human Services Data Specification](https://docs.openreferral.org/) (HSDS) is the common format for sharing service directories. This isn't a full HSDS tool: HSDS splits a service across many linked tables, and this uses one row for each. Columns with these HSDS 3.0 names are understood, so a flat export needs less retyping.

| HSDS | Here |
| --- | --- |
| `service.name` | Name |
| `service.description` | Description |
| `service.url` | Website |
| `service.email` | Email |
| `service.application_process` | How to get help |
| `service.fees_description` | Cost |
| `service.eligibility_description` | Who it is for |
| `service.interpretation_services` | Interpreter |
| `service.assured_date` | Last checked |
| `phone.number` | Phone |
| `address.address_1` | Address |
| `location.latitude`, `location.longitude` | Map position |

Type the column name without the part before the dot.
