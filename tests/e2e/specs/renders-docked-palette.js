// The question palette is docked on the right from 1280px (always open, no menu button)
// and is a drawer opened by the menu button below that. See docs/TEST_PLAYER_UI.md.

describe("Question palette placement", () => {
  beforeEach(() => {
    cy.intercept("GET", Cypress.env("backend") + "/quiz/*", {
      fixture: "assessment_quiz_without_answers.json",
    });
    cy.intercept("POST", "/sessions/", { fixture: "new_session.json" });
    cy.intercept("PATCH", "/session_answers/**", { status: 200 });
    cy.intercept("PATCH", "/sessions/*", { body: { time_remaining: 100 } });
    cy.intercept(
      "GET",
      Cypress.env("backend") + "/organizations/authenticate/*",
      { fixture: "org_authentication.json" }
    );
  });

  const startQuiz = () => {
    cy.visit("/quiz/abcd?userId=test_student&apiKey=pqr");
    cy.get('[data-test="startQuiz"]').trigger("click");
  };

  describe("laptop (1280px)", () => {
    beforeEach(() => {
      cy.viewport(1280, 800);
      startQuiz();
    });

    it("shows the palette docked, with no menu button", () => {
      cy.get('[data-test="questionPalette"]').should("be.visible");
      cy.get('[data-test="togglePaletteButton"]').should("not.exist");
      cy.get('[data-test="paletteBackdrop"]').should("not.exist");
    });

    it("draws the title / ID strip once, above the question and the palette", () => {
      cy.get('[data-test="context-strip"]')
        .should("have.length", 1)
        .and("be.visible");
    });

    it("keeps the palette open after picking a question", () => {
      cy.get('[data-test="paletteItem-2"]').trigger("click");
      cy.get('[data-test="question-number"]').should("have.text", "Q.3");
      cy.get('[data-test="questionPalette"]').should("be.visible");
      cy.get('[data-test="paletteItem-2"]').should(
        "have.attr",
        "aria-current",
        "true"
      );
    });

    it("pins the legend inside the docked palette", () => {
      cy.get('[data-test="palette-legend"]').should("be.visible");
    });

    it("scrolls to the current question's tile, above the legend", () => {
      cy.viewport(1280, 520);
      const expectCurrentTileInView = () =>
        cy.get('[data-test="questionPalette"]').should(($palette) => {
          const box = (selector) =>
            $palette.find(selector)[0].getBoundingClientRect();
          const tile = box('[aria-current="true"]');
          expect(tile.top).to.be.at.least(
            $palette[0].getBoundingClientRect().top
          );
          expect(tile.bottom).to.be.at.most(
            box('[data-test="palette-legend"]').top
          );
        });

      cy.get('[data-test="paletteItem-22"]').trigger("click");
      expectCurrentTileInView();
      cy.get('[data-test="nextQuestionButton"]').trigger("click");
      cy.get('[data-test="question-number"]').should("have.text", "Q.24");
      expectCurrentTileInView();
      cy.get('[data-test="paletteItem-0"]').trigger("click");
      expectCurrentTileInView();
    });

    it("goes back to the drawer when the window narrows", () => {
      cy.viewport(1024, 768);
      cy.get('[data-test="questionPalette"]').should("not.exist");
      cy.get('[data-test="togglePaletteButton"]')
        .should("be.visible")
        .trigger("click");
      cy.get('[data-test="questionPalette"]').should("be.visible");
      cy.get('[data-test="paletteBackdrop"]').should("exist");
    });
  });

  describe("tablet (1024px)", () => {
    beforeEach(() => {
      cy.viewport(1024, 768);
      startQuiz();
    });

    it("hides the palette until the menu button opens it, and closes it on a pick", () => {
      cy.get('[data-test="questionPalette"]').should("not.exist");
      cy.get('[data-test="togglePaletteButton"]').trigger("click");
      cy.get('[data-test="questionPalette"]').should("be.visible");
      cy.get('[data-test="paletteItem-1"]').trigger("click");
      cy.get('[data-test="question-number"]').should("have.text", "Q.2");
      cy.get('[data-test="questionPalette"]').should("not.exist");
    });
  });
});
