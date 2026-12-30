const { Annotation } = require("@langchain/langgraph");

const agentState = Annotation.Root({
    document: Annotation(),
    inputCode: Annotation(),
    userProfile: Annotation(),
    importedConstructs: Annotation(),
    documentationContext: Annotation(),
    outputString: Annotation(),
    outputStructure: Annotation(),
    syntaxCheckMessage: Annotation(),
    critique: Annotation(),
    modelName: Annotation(),
    llmProvider: Annotation(),
    maxAttempts: Annotation(),
    currentAttemptNumber: Annotation(),
    llmAPI: Annotation()
});

module.exports = { agentState }