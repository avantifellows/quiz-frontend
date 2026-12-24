// A save can reach the server even when its reply never reaches the student. The answer has to
// stay on screen, be sent again, and be what End Test submits.
const backend = Cypress.env("backend");

function visitQuiz(query) {
  cy.intercept("GET", backend + "/quiz/*", {
    fixture: "multi_qset_omr_without_answers.json",
  });
  cy.intercept("POST", "/sessions/", {
    fixture: "new_session_for_multiset_quiz.json",
  });
  cy.intercept("GET", backend + "/organizations/authenticate/*", {
    fixture: "org_authentication.json",
  });
  cy.intercept("PATCH", "/session_answers/*/update-multiple-answers", {
    body: {},
  }).as("endTestAnswers");
  cy.intercept("PATCH", "/sessions/*", (req) => {
    if (req.body.event === "dummy-event") req.alias = "heartbeat";
    req.reply({ body: { time_remaining: 1000 } });
  });
  // control only the 20s heartbeat; toasts need real timeouts to close
  cy.clock(null, ["setInterval", "clearInterval"]);
  cy.visit(`/quiz/abcd?userId=test_student&apiKey=pqr${query}`);
  cy.get('[data-test="startQuiz"]').trigger("click");
}

function answerFirstQuestion(option) {
  cy.get('[data-test="SinglePageItem-0"]')
    .find(`[data-test="optionSelector-${option}"]`)
    .trigger("click");
}

function firstOption(option) {
  return cy
    .get('[data-test="SinglePageItem-0"]')
    .find(`[data-test="optionSelector-${option}"]`);
}

function endTest() {
  cy.get('[data-test="endTestButton"]').first().trigger("click");
  cy.get('[data-test="summaryYesButton"]').trigger("click");
}

describe("Answers whose save got no reply", () => {
  [
    ["no reply", { forceNetworkError: true }],
    ["a server error", { statusCode: 503 }],
  ].forEach(([name, failure]) => {
    it(`keeps, resends and submits the student's last choice after ${name}`, () => {
      let failing = false;
      cy.intercept("PATCH", /\/session_answers\/[^/]+\/\d+$/, (req) => {
        req.reply(failing ? failure : { body: {} });
      }).as("save");
      visitQuiz("&omrMode=true");

      answerFirstQuestion(0);
      cy.wait("@save").then(() => {
        failing = true;
      });
      answerFirstQuestion(1);
      cy.wait("@save");

      cy.contains("Q.1 is not saved yet").should("be.visible");
      firstOption(1).should("be.checked");

      cy.tick(20000);
      cy.wait("@heartbeat")
        .its("request.body.answer_updates")
        .should("deep.equal", [[0, { answer: [1], marked_for_review: false }]]);
      cy.contains("Q.1 is not saved yet").should("not.exist");

      endTest();
      cy.wait("@endTestAnswers")
        .its("request.body.0.1.answer")
        .should("deep.equal", [1]);
    });
  });

  it("puts the previous answer back, on screen too, when the server refuses the new one", () => {
    let refuse = false;
    cy.intercept("PATCH", /\/session_answers\/[^/]+\/\d+$/, (req) => {
      req.reply(refuse ? { statusCode: 422, body: {} } : { body: {} });
    }).as("save");
    visitQuiz("&omrMode=true");

    answerFirstQuestion(0);
    cy.wait("@save").then(() => {
      refuse = true;
    });
    answerFirstQuestion(1);
    cy.wait("@save");

    cy.contains("Answer for Q.1 not saved").should("be.visible");
    firstOption(0).should("be.checked");
    firstOption(1).should("not.be.checked");
  });
});
