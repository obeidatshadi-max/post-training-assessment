# Tests

Run all: `node --test "tests/*.test.*"`

SQL tests use PGlite (in-memory Postgres). Set `PGLITE` to the path of
`@electric-sql/pglite/dist/index.js`; by default they use the copy in
`../styleshift-app/node_modules`.
