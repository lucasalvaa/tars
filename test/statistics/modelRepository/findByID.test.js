const assert = require("assert");
const initSqlJs = require("sql.js");
const {createModelRepository} = require("../../../src/statistics/repository/ModelRepository");

describe("ModelRepository - findById()", function () {
    let SQL;
    let db;
    let modelRepository;

    before(async function () {
        SQL = await initSqlJs();
    });

    beforeEach(function () {
        db = new SQL.Database();

        db.run(`
            CREATE TABLE Models (
                id INTEGER PRIMARY KEY,
                name TEXT NOT NULL,
                provider TEXT NOT NULL,
                UNIQUE(provider, name),
                CHECK (provider IN ('openai', 'ollama', 'anthropic', 'google'))
            );
        `);

        modelRepository = createModelRepository(db);
    });

    afterEach(function () {
        db.close();
    });

    it("TC01: returns null when the ID is valid but no model exists", function () {
        const id = 1;
        const result = modelRepository.findById(id);
        assert.strictEqual(result, null);
    });

    it("TC02: returns the entry when the ID is valid and the model exists", function () {
        db.run(`
            INSERT INTO Models (name, provider)
            VALUES (?, ?)
        `, ["gpt-4o", "openai"]);

        const id = db.exec("SELECT last_insert_rowid() AS id")[0].values[0][0];

        const result = modelRepository.findById(id);

        assert.deepStrictEqual(result, {
            id,
            name: "gpt-4o",
            provider: "openai"
        });
    });

    it("TC03: missing ID", function () {
        assert.throws(() => {
            modelRepository.findById(null);
        }, {
            name: "TypeError",
            message: "Missing ID."
        });
    });

    it("TC04: wrong ID type", function () {
        assert.throws(() => {
            modelRepository.findById("1");
        }, {
            name: "TypeError",
            message: "ID must be a number."
        });
    });

    it("TC05: the given ID is less or equals to 0", function () {
        assert.throws(() => {
            modelRepository.findById(0);
        }, {
            name: "RangeError",
            message: "ID must be an integer greater than 0."
        });
    });

    it("TC06: the given ID is a number but not an integer", function () {
        assert.throws(() => {
            modelRepository.findById(3.5);
        }, {
            name: "RangeError",
            message: "ID must be an integer greater than 0."
        });
    });
});