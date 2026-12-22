const assert = require("assert");
const initSqlJs = require("sql.js");
const {createRequestRepository} = require("../../../src/statistics/repository/RequestRepository");

describe("RequestRepository - insert()", function () {

    let SQL;
    let db;
    let requestRepository;

    before(async function () {
        SQL = await initSqlJs();
    });

    beforeEach(function () {
        db = new SQL.Database();
        db.run("PRAGMA foreign_keys = ON");

        db.run(`
            CREATE TABLE Models (
                id INTEGER PRIMARY KEY,
                name TEXT NOT NULL,
                provider TEXT NOT NULL,
                UNIQUE(provider, name),
                CHECK (provider IN ('openai', 'ollama', 'anthropic', 'google'))
            );
        `);

        db.run(`
            INSERT INTO Models (id, name, provider)
            VALUES (1, 'gpt-4o', 'openai')
        `);

        db.run(`
            CREATE TABLE Requests (
                id INTEGER PRIMARY KEY,
                model_id INTEGER NOT NULL,
                in_tokens INTEGER NOT NULL,
                out_tokens INTEGER NOT NULL,
                type TEXT,
                timestamp TEXT DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (model_id) REFERENCES Models(id)
            );
        `);

        requestRepository = createRequestRepository(db);
    });

    afterEach(function () {
        db.close();
    });

    function queryOne(sql, params = []) {
        const statement = db.prepare(sql);
        try {
            statement.bind(params);
            return statement.step() ? statement.getAsObject() : undefined;
        } finally {
            statement.free();
        }
    }

    it("TC01: inserts a valid request associated with an existing model", function () {
        const request = {
            model_id: 1,
            in_tokens: 120,
            out_tokens: 45
        };

        const id = requestRepository.insert(request);

        assert.equal(typeof id, "number");
        assert.ok(id > 0);
        assert.deepEqual(queryOne(
            "SELECT id, model_id, in_tokens, out_tokens FROM Requests WHERE id = ?",
            [id]
        ), {
            id,
            model_id: 1,
            in_tokens: 120,
            out_tokens: 45
        });
    });

    it("TC02: throws an error when the input tokens are less than or equal to zero", function () {
        assert.throws(() => {
            requestRepository.insert({
                model_id: 1,
                in_tokens: 0,
                out_tokens: 45
            });
        }, {
            name: "RangeError",
            message: 'Input and Output tokens must be a positive integer.'
        });
    });

    it("TC03: throws an error when the input tokens is a number but not an integer", function () {
        assert.throws(() => {
            requestRepository.insert({
                model_id: 1,
                in_tokens: 1.5,
                out_tokens: 45
            });
        }, {
            name: "RangeError",
            message: 'Input and Output tokens must be a positive integer.'
        });
    });

    it("TC04: throws an error when the input tokens are missing", function () {
        assert.throws(() => {
            requestRepository.insert({
                model_id: 1,
                out_tokens: 45
            });
        }, {
            name: 'TypeError',
            message: 'One or more parameters are missing.'
        });
    });

    it("TC05: throws an error when the input tokens are of the wrong type", function () {
        assert.throws(() => {
            requestRepository.insert({
                model_id: 1,
                in_tokens: "120",
                out_tokens: 45
            });
        }, {
            name: 'TypeError',
            message: 'One or more of the parameters provided are of the wrong type.'
        });
    });

    it("TC06: throws an error when the output tokens are less than or equal to zero", function () {
        assert.throws(() => {
            requestRepository.insert({
                model_id: 1,
                in_tokens: 120,
                out_tokens: 0
            });
        }, {
            name: "RangeError",
            message: 'Input and Output tokens must be a positive integer.'
        });
    });

    it("TC07: throws an error when the input tokens is a number but not an integer", function () {
        assert.throws(() => {
            requestRepository.insert({
                model_id: 1,
                in_tokens: 120,
                out_tokens: 1.5
            });
        }, {
            name: "RangeError",
            message: 'Input and Output tokens must be a positive integer.'
        });
    });

    it("TC08: throws an error when the input tokens are missing", function () {
        assert.throws(() => {
            requestRepository.insert({
                model_id: 1,
                in_tokens: 120
            });
        }, {
            name: 'TypeError',
            message: 'One or more parameters are missing.'
        });
    });

    it("TC09: throws an error when the input tokens are of the wrong type", function () {
        assert.throws(() => {
            requestRepository.insert({
                model_id: 1,
                in_tokens: 120,
                out_tokens: "45"
            });
        }, {
            name: 'TypeError',
            message: 'One or more of the parameters provided are of the wrong type.'
        });
    });

    it("TC10: throws an error when the model id doesn't exists in the database", function () {
        assert.throws(() => {
            requestRepository.insert({
                model_id: 999,
                in_tokens: 120,
                out_tokens: 45
            });
        }, {
            name: 'Error',
            message: 'FOREIGN KEY constraint failed'
        })
    });

    it("TC11: throws an error when the model id is missing", function () {
        assert.throws(() => {
            requestRepository.insert({
                in_tokens: 120,
                out_tokens: 45
            });
        }, {
            name: 'TypeError',
            message: 'One or more parameters are missing.'
        });
    });

    it("TC12: throws an error when the type of the model id is wrong", function () {
        assert.throws(() => {
            requestRepository.insert({
                model_id: "1",
                in_tokens: 120,
                out_tokens: 45
            });
        }, {
            name: 'TypeError',
            message: 'One or more of the parameters provided are of the wrong type.'
        });
    });
});