const assert = require("assert");
const initSqlJs = require("sql.js");
const {createModelRepository} = require("../../../src/statistics/repository/ModelRepository");

describe("ModelRepository - insert()", function () {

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

    function queryOne(sql, params = []) {
        const statement = db.prepare(sql);
        try {
            statement.bind(params);
            return statement.step() ? statement.getAsObject() : undefined;
        } finally {
            statement.free();
        }
    }

    // TC01 - Inserimento valido in database vuoto
    it("TC01: inserisce correttamente un modello in un database vuoto", function () {
        const model = {
            name: "gpt-4o",
            provider: "openai"
        };

        const id = modelRepository.insert(model);

        assert.equal(typeof id, "number");
        assert.ok(id > 0);

        const insertedModel = queryOne(
            "SELECT * FROM Models WHERE id = ?",
            [id]
        );

        assert.deepEqual(insertedModel, {
            id,
            name: "gpt-4o",
            provider: "openai"
        });
    });

    // TC02 - Nome assente
    it("TC02: genera un errore quando il nome è assente", function () {
        assert.throws(() => {
                modelRepository.insert({
                    provider: "openai"
                });
            },
            {
            name: 'TypeError',
            message: 'Missing model or provider name.'
            }
        );
    });

    // TC04 - Nome vuoto
    it("TC03: genera un errore quando il nome è vuoto", function () {
        assert.throws(() => {
            modelRepository.insert({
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



    // TC05 - Nome di tipo errato
    it("TC04: genera un errore quando il nome non è una stringa", function () {
        assert.throws(() => {
            modelRepository.insert({
                name: 123,
                provider: "openai"
            });
        }, {
            name: "TypeError",
            message: 'Model name must be a string.'
        });
    });

    // TC06 - Provider assente
    it("TC05: genera un errore quando il provider è assente", function () {
        assert.throws(() => {
            modelRepository.insert({
                name: "gpt-4o"
            });
        }, {
            name: 'TypeError',
            message: 'Missing model or provider name.'
        });
    });

    // TC07 - Provider vuoto
    it("TC06: genera un errore quando il provider è vuoto", function () {
        assert.throws(() => {
            modelRepository.insert({
                name: "gpt-4o",
                provider: ""
            });
        }, {
            name: 'RangeError',
            message: 'Model name or provider cannot be empty.'
        });
    });

    // TC08 - Provider non supportato
    it("TC07: genera un errore quando il provider non è supportato", function () {
        assert.throws(() => {
            modelRepository.insert({
                name: "llama",
                provider: "meta"
            });
        }, {
            name: 'RangeError',
            message: 'This provider is not supported.'
        });
    });

    // TC09 - Modello duplicato
    it("TC08: genera un errore quando si inserisce un modello già presente", function () {
        const model = {
            name: "gpt-4o",
            provider: "openai"
        };

        modelRepository.insert(model);

        assert.throws(() => {
            modelRepository.insert(model);
        }, {
            name: 'Error',
            message: "This model already exists."
        });

        const count = queryOne(
            "SELECT COUNT(*) AS count FROM Models"
        ).count;

        assert.equal(count, 1);
    });
});
