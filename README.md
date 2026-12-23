# letiz: fake records, same every time

`fakerows.mjs` generates fake records for tests from a small JSON schema, as JSON, JSON Lines or CSV. A seed makes the data repeatable, so a failing test stays failing while you debug it.

## A schema

Each key is a column; each value is a type, with arguments after colons. This is `users.schema.json`:

```json
{
  "id": "id",
  "name": "name",
  "email": "email",
  "role": "oneof:admin|editor|viewer",
  "joined": "date:2024-01-01:2024-12-31",
  "score": "int?:1:100",
  "source": "oneof:letiz"
}
```

## Recipe: a CSV fixture

```
$ node fakerows.mjs users.schema.json -n 3 -f csv --seed 7
id,name,email,role,joined,score,source
1,Ada Alder,lena.1@example.test,viewer,2024-07-09,47,letiz
2,Gita Heath,dario.2@example.test,admin,2024-10-06,20,letiz
3,Dario Flint,dario.3@example.test,viewer,2024-03-31,20,letiz
```

## Recipe: one object per line

```
$ node fakerows.mjs users.schema.json -n 2 -f jsonl
{"id":1,"name":"Hugo Alder","email":"gita.1@example.test","role":"viewer","joined":"2024-12-20","score":62,"source":"letiz"}
{"id":2,"name":"Fenn Juniper","email":"fenn.2@example.test","role":"editor","joined":"2024-02-20","score":25,"source":"letiz"}
```

## Recipe: exercising null handling

Put `?` right after any type name, as in `int?:1:100`. Roughly one value in five becomes `null` (an empty cell in CSV).

## Recipe: a constant column

A `oneof` with a single choice repeats it on every row, like `source` above.

## Recipe: load it in a test

Write the fixture once, then read it like any other JSON file:

    node fakerows.mjs users.schema.json -n 50 --seed 42 > users.json

For bulk inputs, `-f jsonl` gives one record per line, convenient for code that reads a stream. CSV output quotes any cell containing a comma, quote or line break and doubles inner quotes.

## The types

- `id`: 1, 2, 3 and so on
- `uuid`: version 4 layout, drawn from the seeded generator
- `first`, `name`: from short built-in lists
- `email`: always under `example.test`, a reserved domain, with the row number so addresses are unique
- `int:a:b` (default 0 to 100), `float:a:b` (default 0 to 1, two decimals)
- `bool:p`: true with probability `p`, default 0.5
- `date:from:to`: ISO dates, default 2020 through 2025
- `word`, `words:n`
- `oneof:x|y|z`

## Flags

`-n` sets the row count (default 10, at most 1000000), `--seed` an integer (default 1), and `-f` one of `json`, `jsonl`, `csv`.

## Good to know

Output repeats for the same schema, seed and tool version. Adding or reordering fields changes the values that follow, so pin fixtures you care about to a file.

The name lists are tiny, so names repeat quickly, and `name` and `email` are picked independently: row one may be called Ada with an address for Lena. The generator is not cryptographically random; never use its `uuid` as a secret. An unknown type or a reversed range exits 1 with a message.
