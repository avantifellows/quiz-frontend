<template>
  <div class="h-full flex flex-col bg-white w-full justify-between absolute">
    <!-- Assessment Header -->
    <Header
      v-if="isQuizAssessment"
      :hasQuizEnded="hasQuizEnded"
      :hasTimeLimit="quizTimeLimit != null"
      v-model:isPaletteVisible="isPaletteVisible"
      :isPaletteDocked="isPaletteDocked"
      :timeRemaining="timeRemaining"
      :isSessionAnswerRequestProcessing="$props.isSessionAnswerRequestProcessing"
      :warningTimeLimit="timeLimitWarningThreshold"
      :title="title"
      :userId="userId"
      :quizType="quizType"
      :displayId="displayId"
      @time-limit-warning="displayTimeLimitWarning"
      @end-test="endTest"
      @end-test-by-time="endTestByTime"
      data-test="header"
    ></Header>
    <InfoBar
      v-if="!isQuizAssessment"
      :title="title"
      :userId="userId"
      :displayId="displayId"
      data-test="infoBar"
    />
    <div
      class="scroll-container flex flex-col grow bg-white sm:bg-gray-100 w-full justify-between overflow-hidden"
    >
      <!-- Docked layout (>= 1280px): the title / ID strip and the footer span the full width;
           between them, the question (left) and the palette card (right) sit side by side.
           Otherwise the wrapper is display:contents and the strip scrolls inside Body. -->
      <InfoBar
        v-if="isPaletteDocked"
        :title="title"
        :userId="userId"
        :displayId="displayId"
        class="flex-none mt-[60px]"
        data-test="context-strip"
      />
      <div :class="isPaletteDocked ? 'flex flex-1 min-h-0' : 'contents'">
      <Body
        :userId="userId"
        :displayId="displayId"
        :text="currentQuestion.text"
        :solutionText="(currentQuestion.solution || []).join('<br>')"
        :class="bodyContainerClass"
        :options="currentQuestion.options"
        :correctAnswer="questionCorrectAnswer"
        :questionType="questionType"
        :isGradedQuestion="isGradedQuestion"
        :maxCharLimit="currentQuestion.max_char_limit"
        :matrixSize="currentQuestion.matrix_size"
        :matrixRows="currentQuestion.matrix_rows"
        :isPortrait="isPortrait"
        :imageData="currentQuestion?.image"
        :difficulty="currentQuestion.metadata?.difficulty_label || currentQuestion.metadata?.difficulty"
        :difficultyBadgeClass="currentQuestion.metadata?.difficulty_badge_class"
        :displaySolution="displaySolution"
        :draftAnswer="draftResponses[questionOrder[currentQuestionIndex]]"
        :submittedAnswer="currentQuestionResponseAnswer"
        :isAnswerSubmitted="isAnswerSubmitted"
        :isMarkedForReview="isMarkedForReview"
        :isSessionAnswerRequestProcessing="$props.isSessionAnswerRequestProcessing"
        :isPaletteVisible="isPaletteVisible && !isPaletteDocked"
        :showContextStrip="!isPaletteDocked"
        :isPaletteDocked="isPaletteDocked"
        :isDraftAnswerCleared="isDraftAnswerCleared"
        :quizType="quizType"
        :hasQuizEnded="hasQuizEnded"
        :optionalLimitReached="optionalLimitReached"
        :questionSetTitle="questionSetTitle"
        :currentQuestionIndex="currentQuestionIndex"
        :questionSetStates="questionSetStates"
        :title="title"
        :subject="subject"
        :testFormat="testFormat"
        :maxMarks="maxMarks"
        :maxQuestionsAllowedToAttempt="maxQuestionsAllowedToAttempt"
        :quizTimeLimit="quizTimeLimit"
        :numQuestions = "numQuestions"
        :questionOrder="questionOrder"
        :isRequiredQuestion="areAllQuestionsRequired && currentQuestion.required !== false"
        @option-selected="questionOptionSelected"
        @subjective-answer-entered="subjectiveAnswerUpdated"
        @numerical-answer-entered="numericalAnswerUpdated"
        @matrix-option-selected="matrixOptionSelected"
        @matrix-numerical-updated="matrixNumericalUpdated"
        @matrix-subjective-updated="matrixSubjectiveUpdated"
        @navigate="navigateToQuestion"
        :key="reRenderKey"
        data-test="body"
        ref="body"
      ></Body>
      <!-- Not inside Body: Body re-renders on every question change, which would reset the
           palette's scroll position and tab. -->
      <QuestionPalette
        v-if="isPaletteDocked"
        v-bind="paletteBindings"
        class="flex-none w-[400px] my-4 mr-4 bg-white rounded-xl border border-gray-200 shadow-sm overflow-y-auto pb-0 bp-500:pb-0"
        @navigate="navigateToQuestion"
        data-test="questionPalette"
      ></QuestionPalette>
      </div>
      <Footer
        :isAnswerSubmitted="isAnswerSubmitted"
        :isMarkedForReview="isMarkedForReview"
        :isPreviousButtonShown="currentQuestionIndex > 0"
        :isNextButtonShown="currentQuestionIndex != questions.length - 1"
        :isSubmitEnabled="isAttemptValid"
        :quizType="quizType"
        :hasQuizEnded="hasQuizEnded"
        :isSessionAnswerRequestProcessing="$props.isSessionAnswerRequestProcessing"
        :continueAfterAnswerSubmit="$props.continueAfterAnswerSubmit"
        @submit="submitQuestion"
        @continue="showNextQuestion"
        @previous="showPreviousQuestion"
        @clear="clearAnswer"
        @mark-for-review="markForReviewQuestion"
        data-test="footer"
      ></Footer>
    </div>

    <!-- Dims the question and footer behind the overlay palette; clicking it closes the palette.
         Same z-index as the footer but later in the DOM, so it sits above it. Not used when docked. -->
    <div
      v-if="isPaletteVisible && !isPaletteDocked"
      class="fixed inset-x-0 bottom-0 top-[52px] lg:top-[60px] z-50 bg-black/40"
      @click="isPaletteVisible = false"
      data-test="paletteBackdrop"
    ></div>

    <!-- Palette drawer below 1280px, sliding in on the right (docked version: see above) -->
    <QuestionPalette
      v-if="isPaletteVisible && !isPaletteDocked"
      v-bind="paletteBindings"
      class="fixed right-0 top-[52px] lg:top-[60px] bottom-0 w-full max-w-md z-50 bg-white overflow-y-auto"
      @navigate="navigateToQuestion"
      data-test="questionPalette"
    >
    </QuestionPalette>
  </div>
</template>

<script lang="ts">
import Body from "./Body.vue"
import Footer from "./Footer.vue"
import Header from "./Header.vue"
import InfoBar from "./InfoBar.vue"
import QuestionPalette from "./Palette/QuestionPalette.vue"
import {
  defineComponent,
  PropType,
  reactive,
  toRefs,
  onUnmounted,
  computed,
  watch
} from "vue"
import {
  isScreenPortrait
} from "@/services/Functional/Utilities";
import {
  Question,
  SubmittedResponse,
  DraftResponse,
  quizType,
  QuestionSetIndexLimits,
  questionSetPalette,
  TimeLimit,
  quizTitleType,
  testFormat
} from "@/types"
import { useToast, POSITION, TYPE } from "vue-toastification"
import { showGuidanceToast } from "@/services/Functional/GuidanceToasts";
const clonedeep = require("lodash.clonedeep");

export default defineComponent({
  name: "QuestionModal",
  components: {
    Body,
    Footer,
    Header,
    InfoBar,
    QuestionPalette
  },
  props: {
    questions: {
      required: true,
      type: Array as PropType<Question[]>
    },
    questionOrder: {
      required: true,
      type: Array as PropType<number[]>
    },
    currentQuestionIndex: {
      type: Number,
      default: 0
    },
    shuffledQuestionIndex: {
      type: Number,
      default: 0
    },
    hasQuizEnded: {
      type: Boolean,
      default: false
    },
    responses: {
      required: true,
      type: Array as PropType<SubmittedResponse[]>
    },
    isSessionAnswerRequestProcessing: {
      type: Boolean,
      default: false
    },
    continueAfterAnswerSubmit: {
      type: Boolean,
      default: false
    },
    quizType: {
      type: String as PropType<quizType>,
      default: "homework"
    },
    numQuestions: {
      type: Number,
      default: 0
    },
    maxQuestionsAllowedToAttempt: {
      type: Number,
      default: 0
    },
    questionSetTitle: {
      type: String,
      default: ""
    },
    qsetIndexLimits: {
      required: true,
      type: Object as PropType<QuestionSetIndexLimits>
    },
    questionSetStates: {
      type: Array as PropType<questionSetPalette[]>,
      default: () => []
    },
    quizTimeLimit: {
      type: Object as PropType<TimeLimit> || null,
      default: null
    },
    timeRemaining: {
      type: Number,
      default: 0
    },
    userId: {
      type: String,
      default: ""
    },
    displayId: {
      type: String,
      default: "",
    },
    title: {
      required: true,
      type: [null, String] as PropType<quizTitleType>,
    },
    subject: {
      type: String,
      required: true,
    },
    maxMarks: {
      type: Number,
      required: true
    },
    testFormat: {
      type: [null, String] as PropType<testFormat>,
      required: true
    },
    displaySolution: {
      type: Boolean,
      default: true
    },
    areAllQuestionsRequired: {
      type: Boolean,
      default: false
    }
  },
  setup(props, context) {
    const state = reactive({
      localCurrentQuestionIndex: props.currentQuestionIndex as number, // local copy of currentQuestionIndex
      localShuffledQuestionIndex: props.shuffledQuestionIndex as number, // local copy of shuffled question Index
      localResponses: props.responses as SubmittedResponse[], // local copy of responses
      previousLocalResponse: {} as SubmittedResponse, // save previous answer for current question
      isPortrait: true,
      draftResponses: [] as DraftResponse[], // stores the options selected by the user but not yet submitted
      toast: useToast(),
      isDraftAnswerCleared: false, // whether the draft answer has been cleared but not yet submitted
      isPaletteVisible: false, // whether the question palette is visible
      isWideScreen: false, // >= 1280px: the palette is docked on the right instead of an overlay
      reRenderKey: false // a key to re-render a component
    })

    // display warning when time remaining goes below this threshold (in minutes)
    const timeLimitWarningThreshold: number = 3

    function checkScreenOrientation() {
      state.isPortrait = isScreenPortrait()
    }

    function navigateToQuestion(questionIndex: number) {
      context.emit("fetch-question-bucket", questionIndex)
      state.reRenderKey = !state.reRenderKey
      resetState()
      state.localCurrentQuestionIndex = questionIndex;
      if (!isPaletteDocked.value) state.isPaletteVisible = false // a docked palette stays open
    }

    watch(
      () => state.localCurrentQuestionIndex,
      (newValue) => {
        context.emit("update:currentQuestionIndex", newValue)
        state.localShuffledQuestionIndex = props.questionOrder[newValue]
        context.emit("update:shuffledQuestionIndex", props.questionOrder[newValue])
      }
    )

    watch(
      () => props.currentQuestionIndex,
      (newValue: Number) => {
        state.localCurrentQuestionIndex = newValue.valueOf()
        if (!props.hasQuizEnded && optionalLimitReached.value && currentQuestionResponseAnswer.value == null) {
          showGuidanceToast(
            state.toast,
            "max-questions",
            TYPE.WARNING,
            `You have already attempted maximum allowed (${props.maxQuestionsAllowedToAttempt}) questions in current section (Q.${props.qsetIndexLimits.low + 1} - Q.${props.qsetIndexLimits.high}).

To attempt Q.${props.currentQuestionIndex + 1}, unselect an answer to another question in this section.
            `,
            {
              position: POSITION.TOP_CENTER,
              timeout: 7000,
              draggablePercent: 0.4
            }
          )
          context.emit("test-optional-warning-shown");
        }
      }
    )

    watch(
      () => state.localResponses,
      (newValue) => {
        context.emit("update:responses", newValue)
      },
      { deep: true }
    )

    watch(
      () => state.previousLocalResponse,
      (newValue) => {
        context.emit("update:previousResponse", newValue)
      },
      { deep: true }
    )

    /**
     * triggered upon selecting an option
     */
    function questionOptionSelected(answer: number | string) {
      if (isQuestionTypeSingleChoice.value && typeof answer == "number") {
        // for MCQ, simply set the option as the current response
        state.draftResponses[state.localShuffledQuestionIndex] = [answer]
        return
      }

      if (isQuestionTypeMultiChoice.value || isQuestionTypeMatrixMatch.value) {
        // example for matrixmatch: currentResponse = [AQ, BR, CS]
        // answer: CT
        // updated answer -> [AQ, BR, CS, CT]
        // if answer: CS, updated answer -> [AQ, BR]
        if (state.draftResponses[state.localShuffledQuestionIndex] == null) {
          state.draftResponses[state.localShuffledQuestionIndex] = []
        }

        let currentResponse = clonedeep(state.draftResponses[state.localShuffledQuestionIndex])
        if (Array.isArray(currentResponse)) {
          const answerPositionInResponse = currentResponse.indexOf(answer)
          if (answerPositionInResponse != -1) {
            currentResponse.splice(answerPositionInResponse, 1)
            if (currentResponse.length == 0) {
            // if all options unselected, set answer to null
              currentResponse = null;
            }
          } else {
            currentResponse.push(answer)
            currentResponse.sort()
          }
        }
        state.draftResponses[state.localShuffledQuestionIndex] = currentResponse
      }
    }

    function submitQuestion() {
      if (!state.localResponses.length) return
      // Save previous response before modifying, so we can revert on API failure
      state.previousLocalResponse = clonedeep(state.localResponses[state.localShuffledQuestionIndex]);

      state.localResponses[state.localShuffledQuestionIndex].answer =
        state.draftResponses[state.localShuffledQuestionIndex]
      if (state.draftResponses[state.localShuffledQuestionIndex] != null) {
        // question is answered => set review to false
        state.localResponses[state.localShuffledQuestionIndex].marked_for_review = false;
      }
      context.emit("submit-question")
    }

    function clearAnswer() {
      state.reRenderKey = !state.reRenderKey
      state.draftResponses[state.localShuffledQuestionIndex] = null
      state.isDraftAnswerCleared = true
    }

    function markForReviewQuestion() {
      state.previousLocalResponse = clonedeep(state.localResponses[state.localShuffledQuestionIndex]);
      state.localResponses[state.localShuffledQuestionIndex].marked_for_review = true;
      let markForReviewInfoText = `Question ${props.currentQuestionIndex + 1} is marked for review.`
      if (state.localResponses[state.localShuffledQuestionIndex].answer != null) {
        markForReviewInfoText += `\nAnswer to Question ${props.currentQuestionIndex + 1} is cleared!`
        clearAnswer()
        submitQuestion()
      } else if (state.draftResponses[state.localShuffledQuestionIndex] != null) {
        markForReviewInfoText += "\nThis action does not save your answer!"
      }
      showGuidanceToast(
        state.toast,
        `marked-for-review-${props.currentQuestionIndex}`,
        TYPE.INFO,
        markForReviewInfoText,
        {
          position: POSITION.TOP_LEFT,
          timeout: 3500,
        }
      )
      context.emit("update-review-status")
    }

    function showNextQuestion() {
      // It toggles the reRenderKey from 0 to 1 or 1 to 0. And changing the reRender key, re-renders the component.
      // we reRender the whole component as textarea is holding the details which is not getting updated
      // https://michaelnthiessen.com/force-re-render/
      state.reRenderKey = !state.reRenderKey
      resetState()
      if (
        state.localCurrentQuestionIndex < props.questions.length - 1 ||
        props.hasQuizEnded ||
        !isQuizAssessment.value
      ) {
        // if bucket corresponding to index has not been fetched yet, this emit will fetch it
        // if bucket has already been fetched, emit will have no effect
        context.emit("fetch-question-bucket", state.localCurrentQuestionIndex + 1)

        state.localCurrentQuestionIndex += 1;
      } else {
        showGuidanceToast(
          state.toast,
          "last-question",
          TYPE.SUCCESS,
          'No more questions, please press "End Test" if you are done 👉',
          {
            position: POSITION.TOP_LEFT,
            timeout: 3000,
          }
        )
      }
    }

    function showPreviousQuestion() {
      state.reRenderKey = !state.reRenderKey
      resetState()
      // if bucket corresponding to index has not been fetched yet, this emit will fetch it
      // if bucket has already been fetched, emit will have no effect
      context.emit("fetch-question-bucket", state.localCurrentQuestionIndex - 1)
      state.localCurrentQuestionIndex -= 1
    }

    function resetState() {
      if (
        (state.isDraftAnswerCleared || isAnswerSubmitted.value) &&
        state.draftResponses[state.localShuffledQuestionIndex] !=
          currentQuestionResponseAnswer.value
      ) {
        state.draftResponses[state.localShuffledQuestionIndex] =
          currentQuestionResponseAnswer.value
      }
      state.isDraftAnswerCleared = false
      // state.toast.clear() // if toast exists in current state, clear when you switch state
    }

    function numericalAnswerUpdated(answer: number | null) {
      state.draftResponses[state.localShuffledQuestionIndex] = answer
    }

    /** update the attempt to the current question - valid for subjective questions */
    function subjectiveAnswerUpdated(answer: string) {
      state.draftResponses[state.localShuffledQuestionIndex] = answer
    }

    /** update matrix rating answer */
    function matrixOptionSelected(row: string, optionIndex: number) {
      const currentDraft = state.draftResponses[state.localShuffledQuestionIndex] as Record<string, number> || {};
      currentDraft[row] = optionIndex;
      state.draftResponses[state.localShuffledQuestionIndex] = currentDraft;
    }

    /** update matrix numerical answer */
    function matrixNumericalUpdated(row: string, value: string | null) {
      const currentDraft: Record<string, string> = {};

      // Copy existing values, converting to strings if needed
      const existing = state.draftResponses[state.localShuffledQuestionIndex];
      if (existing && typeof existing === 'object' && !Array.isArray(existing)) {
        Object.entries(existing).forEach(([key, val]) => {
          currentDraft[key] = String(val);
        });
      }

      if (value === null) {
        delete currentDraft[row];
      } else {
        currentDraft[row] = value;
      }
      state.draftResponses[state.localShuffledQuestionIndex] = Object.keys(currentDraft).length > 0 ? currentDraft : null;
    }

    /** update matrix subjective answer */
    function matrixSubjectiveUpdated(row: string, value: string | null) {
      const currentDraft: Record<string, string> = {};

      const existing = state.draftResponses[state.localShuffledQuestionIndex];
      if (existing && typeof existing === 'object' && !Array.isArray(existing)) {
        Object.entries(existing).forEach(([key, val]) => {
          currentDraft[key] = String(val);
        });
      }

      if (value == null || value.trim() === "") {
        delete currentDraft[row];
      } else {
        currentDraft[row] = value;
      }

      state.draftResponses[state.localShuffledQuestionIndex] = Object.keys(currentDraft).length > 0 ? currentDraft : null;
    }

    function endTest() {
      // Confirmation is now handled by the EndTestSummaryModal (in Player.vue);
      // close the overlay palette so it can't cover the modal (a docked one sits below it),
      // then forward the request.
      if (!isPaletteDocked.value) state.isPaletteVisible = false;
      context.emit("end-test")
    }

    function endTestByTime() {
      // time is up: submit without asking, so this must not go through the summary modal
      if (!props.hasQuizEnded && isQuizAssessment.value) {
        if (!isPaletteDocked.value) state.isPaletteVisible = false;
        context.emit("end-test-by-time")
      }
    }

    onUnmounted(() => {
      // remove listeners
      window.removeEventListener("resize", checkScreenOrientation)
      if (wideScreenQuery.removeEventListener) wideScreenQuery.removeEventListener("change", onWideScreenChange)
      else wideScreenQuery.removeListener(onWideScreenChange)
    })

    const bodyContainerClass = computed(() => ({
      // fixed header height (Header.vue); when docked the strip above Body takes the offset
      "mt-[52px] lg:mt-[60px]": isQuizAssessment.value && !isPaletteDocked.value,
      "flex-1 min-w-0": isPaletteDocked.value,
    }))

    const currentQuestion = computed(
      () => props.questions[state.localShuffledQuestionIndex]
    )

    const questionType = computed(() => currentQuestion.value.type)

    const questionCorrectAnswer = computed(
      () => currentQuestion.value?.correct_answer
    )

    const isGradedQuestion = computed(() => currentQuestion.value.graded)

    const isQuestionTypeMultiChoice = computed(
      () => questionType.value == "multi-choice"
    )
    const isQuestionTypeSingleChoice = computed(
      () => questionType.value == "single-choice"
    )
    const isQuestionTypeSubjective = computed(
      () => questionType.value == "subjective"
    )

    const isQuestionTypeNumericalInteger = computed(
      () => questionType.value == "numerical-integer"
    )
    const isQuestionTypeNumericalFloat = computed(
      () => questionType.value == "numerical-float"
    )
    const isQuestionTypeMatrixMatch = computed(
      () => questionType.value == "matrix-match"
    )
    const isQuestionTypeMatrixRating = computed(
      () => questionType.value == "matrix-rating"
    )
    const isQuestionTypeMatrixNumerical = computed(
      () => questionType.value == "matrix-numerical"
    )
    const isQuestionTypeMatrixSubjective = computed(
      () => questionType.value == "matrix-subjective"
    )

    const currentQuestionResponse = computed(
      () => props.responses[state.localShuffledQuestionIndex]
    )

    const currentQuestionResponseAnswer = computed(
      () => currentQuestionResponse.value?.answer
    )

    const isAnswerSubmitted = computed(() => {
      if (currentQuestionResponseAnswer.value == null) return false
      if (currentQuestionResponseAnswer.value != null && props.isSessionAnswerRequestProcessing) {
        // answer is set, but session_answer request is still processing
        return false
      }
      if (isQuestionTypeNumericalInteger.value || isQuestionTypeNumericalFloat.value) {
        return true
      }
      if (isQuestionTypeSingleChoice.value || isQuestionTypeMultiChoice.value) {
        return currentQuestionResponseAnswer.value != []
      }
      return true
    })

    const isMarkedForReview = computed(() => {
      return currentQuestionResponse.value.marked_for_review;
    })

    const isAttemptValid = computed(() => {
      if (optionalLimitReached.value && currentQuestionResponseAnswer.value == null) {
        // this cannot be answered
        return false
      }
      const currentDraftResponse = state.draftResponses[
        state.localShuffledQuestionIndex
      ] as DraftResponse
      if (currentDraftResponse == null) {
        return false
      }
      if (isQuestionTypeSubjective.value) return currentDraftResponse != ""
      if (isQuestionTypeNumericalInteger.value || isQuestionTypeNumericalFloat.value) {
        return true
      }
      if (isQuestionTypeMatrixRating.value || isQuestionTypeMatrixNumerical.value || isQuestionTypeMatrixSubjective.value) {
        if (typeof currentDraftResponse !== 'object' || currentDraftResponse === null || Array.isArray(currentDraftResponse)) {
          return false;
        }
        // Check if all matrix rows are filled for matrix-based questions
        const matrixRows = currentQuestion.value?.matrix_rows || [];
        if (matrixRows.length === 0) {
          return false;
        }
        if (isQuestionTypeMatrixSubjective.value) {
          const filledRows = Object.entries(currentDraftResponse).filter(([, val]) => {
            return typeof val === "string" && val.trim() !== "";
          });
          return filledRows.length === matrixRows.length;
        }
        const answeredRows = Object.keys(currentDraftResponse);
        return answeredRows.length === matrixRows.length;
      }
      return Array.isArray(currentDraftResponse) && currentDraftResponse.length > 0
    })

    const isQuizAssessment = computed(() => props.quizType == "assessment")

    const isFormQuiz = computed(() => props.quizType == "form")

    const optionalLimitReached = computed(() => {
      let numSubmittedResponses = 0
      for (let idx = props.qsetIndexLimits.low; idx < props.qsetIndexLimits.high; idx++) {
        const response = props.responses[idx]
        if (response.answer != null) numSubmittedResponses += 1
      }
      if (numSubmittedResponses >= props.maxQuestionsAllowedToAttempt) return true
      return false
    })

    // instantiating draftResponses here
    props.responses.forEach((response) => {
      state.draftResponses.push(response.answer)
    })

    // determine the screen orientation when the item modal is created
    checkScreenOrientation()
    // add listener for screen size being changed
    window.addEventListener("resize", checkScreenOrientation)

    // Large screens (>= 1280px, Tailwind xl) dock the palette on the right, always open (the
    // header hides ☰ there). Narrowing past the breakpoint closes it, so the drawer doesn't
    // pop up over the question on its own.
    const wideScreenQuery = window.matchMedia("(min-width: 1280px)")
    function applyWideScreen(isWide: boolean) {
      state.isWideScreen = isWide
      if (isQuizAssessment.value) state.isPaletteVisible = isWide
    }
    function onWideScreenChange(event: MediaQueryListEvent) {
      applyWideScreen(event.matches)
    }
    applyWideScreen(wideScreenQuery.matches)
    // Safari < 14 only has the older addListener / removeListener
    if (wideScreenQuery.addEventListener) wideScreenQuery.addEventListener("change", onWideScreenChange)
    else wideScreenQuery.addListener(onWideScreenChange)

    /** the palette sits beside the question, on the right (no backdrop, stays open on navigation) */
    const isPaletteDocked = computed(() => state.isWideScreen && isQuizAssessment.value)
    /** props shared by the docked palette and the drawer (docked: pb-0 in its class because
     *  the pinned legend supplies the bottom spacing) */
    const paletteBindings = computed(() => ({
      hasQuizEnded: props.hasQuizEnded,
      isDocked: isPaletteDocked.value,
      questionSetStates: props.questionSetStates,
      currentQuestionIndex: props.currentQuestionIndex,
      title: props.title,
      subject: props.subject,
      testFormat: props.testFormat,
      maxMarks: props.maxMarks,
      numQuestions: props.numQuestions,
      quizTimeLimit: props.quizTimeLimit,
    }))

    // displaying warning when time is lesser than the warning threshold
    function displayTimeLimitWarning() {
      if (!props.hasQuizEnded) {
        showGuidanceToast(
          state.toast,
          "time-left",
          TYPE.WARNING,
            `Only ${timeLimitWarningThreshold} minutes left! Please submit!`,
            {
              position: POSITION.TOP_CENTER,
              timeout: 3000,
              draggablePercent: 0.4
            }
        )
        context.emit("test-warning-shown");
      }
    }

    return {
      isPaletteDocked,
      paletteBindings,
      ...toRefs(state),
      questionOptionSelected,
      submitQuestion,
      showNextQuestion,
      showPreviousQuestion,
      subjectiveAnswerUpdated,
      matrixOptionSelected,
      matrixNumericalUpdated,
      matrixSubjectiveUpdated,
      clearAnswer,
      markForReviewQuestion,
      endTest,
      endTestByTime,
      navigateToQuestion,
      currentQuestion,
      bodyContainerClass,
      questionType,
      questionCorrectAnswer,
      isGradedQuestion,
      currentQuestionResponseAnswer,
      isAnswerSubmitted,
      isMarkedForReview,
      isAttemptValid,
      isQuizAssessment,
      isFormQuiz,
      optionalLimitReached,
      numericalAnswerUpdated,
      isQuestionTypeMatrixSubjective,
      timeLimitWarningThreshold,
      displayTimeLimitWarning
    }
  },
  emits: [
    "update:currentQuestionIndex",
    "update:shuffledQuestionIndex",
    "update:responses",
    "update:previousResponse",
    "submit-question",
    "end-test",
    "end-test-by-time",
    "fetch-question-bucket",
    "test-warning-shown",
    "test-optional-warning-shown",
    "update-review-status"
  ],
});
</script>

<style>
.truncate {
  @apply whitespace-nowrap overflow-hidden overflow-ellipsis;
  max-width: 10em; /*(10em) Adjust this value to determine the maximum width in characters */
}
.scroll-container {
  height: 100vh; /* Adjust the height as per your needs */
  overflow: auto;
}
</style>
