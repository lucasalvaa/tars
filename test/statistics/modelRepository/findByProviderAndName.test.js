const assert = require("assert");
const initSqlJs = require("sql.js");
const {createModelRepository} = require("../../../src/statistics/repository/ModelRepository");

describe("ModelRepository - findByProviderAndName()", function () {
    let SQL;
    let db;
    let modelRepository;

    before(async function () {
        SQL = await initSqlJs();
    });

    beforeEach(function () {
        db = new SQL.Database();

        db.run(`
            CREATE TABLE Models
            (
                id       INTEGER PRIMARY KEY,
                name     TEXT NOT NULL,
                provider TEXT NOT NULL,
                UNIQUE (provider, name),
                CHECK (provider IN ('openai', 'ollama', 'anthropic', 'google'))
            );
        `);

        modelRepository = createModelRepository(db);
    });

    afterEach(function () {
        db.close();
    });

    it("TC01: correctly finds an entry with the given name-provider pair", function () {
        const model = {
            name: "gpt-4o",
            provider: "openai"
        };

        db.run(`
            INSERT INTO Models (name, provider)
            VALUES (?, ?)
        `, [model.name, model.provider]);

        const insertedId = db.exec("SELECT last_insert_rowid() AS id")[0].values[0][0];

        const result = modelRepository.findByProviderAndName(model);
        assert.strictEqual(result, insertedId);
    });

    it("TC02: returns null if the given name-provider pair is syntactically correct but no entry exists", function () {
        const model = {
            name: "gpt-4o",
            provider: "openai"
        };
        const result = modelRepository.findByProviderAndName(model);
        assert.strictEqual(result, null);
    });

    it("TC03: throws a TypeError whether the parameter 'name' is missing", function () {
        assert.throws(() => {
                modelRepository.findByProviderAndName({
                    provider: "openai"
                })
            },
            {
                name: 'TypeError',
                message: 'Missing model or provider name.'
            }
        );
    });

    it("TC04: throws a RangeError whether the parameter 'name' is empty", function () {
        assert.throws(() => {
                modelRepository.findByProviderAndName({
                    name: "",
                    provider: "openai"
                })
            },
            {
                name: 'RangeError',
                message: 'Model name or provider cannot be empty.'
            }
        );
    });

    it("TC05: throws a TypeError whether the parameter 'name' is not a string", function () {
        assert.throws(() => {
            modelRepository.findByProviderAndName({
                name: 123,
                provider: "openai"
            });
        }, {
            name: "TypeError",
            message: 'Model name must be a string.'
        });
    });

    it("TC06: throws a TypeError whether the parameter 'provider' is missing", function () {
        assert.throws(() => {
                modelRepository.findByProviderAndName({
                    name: "gpt-4o"
                })
            },
            {
                name: 'TypeError',
                message: 'Missing model or provider name.'
            }
        );
    });

    it("TC07: throws a RangeError whether the parameter 'provider' is empty", function () {
        assert.throws(() => {
                modelRepository.findByProviderAndName({
                    name: "gpt-4o",
                    provider: ""
                })
            },
            {
                name: 'RangeError',
                message: 'Model name or provider cannot be empty.'
            }
        );
    });

    it("TC08: throws a RangeError whether the 'provider' is not one of the supported providers", function () {
        assert.throws(() => {
            modelRepository.findByProviderAndName({
                name: "llama",
                provider: "meta"
            });
        }, {
            name: 'RangeError',
            message: 'This provider is not supported.'
        });
    });
});