<template>
  <div class="flex flex-col bg-gray-50 w-full h-full overflow-hidden justify-between">
    <Header class="fixed top-0" v-if="isQuizAssessment" :hasQuizEnded="hasQuizEnded"
      :hasTimeLimit="quizTimeLimit != null" :title="title" :userId="userId" :displayId="displayId" :isOmrMode=true
      :isSessionAnswerRequestProcessing="isSessionAnswerRequestProcessing" v-model:isPaletteVisible="isPaletteVisible"
      :timeRemaining="timeRemaining" :warningTimeLimit="timeLimitWarningThreshold"
      @time-limit-warning="displayTimeLimitWarning" @end-test="endTest" @end-test-by-time="endTestByTime"
      data-test="omr-header"></Header>
    <InfoBar
      v-if="!isQuizAssessment"
      :title="title"
      :userId="userId"
      :displayId="displayId"
      data-test="infoBar"
    />
    <div class="flex flex-col w-full h-full -z-10" :class="{ 'mt-[52px] lg:mt-[60px] mb-20': isQuizAssessment }">
      <div class="h-full">
        <div class="scroll-container flex flex-col grow bg-gray-50 w-full justify-between overflow-y-auto" ref="scrollContainer">
          <!-- OMR: test name + ID strip, scrolls with the page (Header.vue has only menu / timer / End Test) -->
          <InfoBar v-if="isQuizAssessment" :title="title" :userId="userId" :displayId="displayId" class="w-full" />
          <div class="flex justify-center w-full mx-auto py-4 px-4 pb-24">
            <div class="flex flex-col w-full sm:w-5/6 max-w-4xl bg-white rounded-lg shadow-sm p-2 sm:p-6 mb-12">
              <div
                v-if="$props.singlePageHeaderText"
                class="mx-4 mt-2 mb-4 text-lg sm:text-xl whitespace-pre-wrap"
                data-test="singlePageHeaderText"
              >
                {{ $props.singlePageHeaderText }}
              </div>
              <div v-for="(questionSetState, index) in questionSetStates" :key="index" class="space-y-2 pb-[56px]"
                v-show="!isSetPaginationEnabled || index === currentSetPageIndex">
                <div v-if="questionSetState.title" class="bg-gray-100">
                  <p :class="titleTextClass" :data-test="`questionSetTitle-${index}`">{{ questionSetState.title }}</p>
                </div>
                <p :class="instructionTextClass" v-html="questionSetState.instructionText"
                  :data-test="`questionSetInstruction-${index}`"></p>
                <div class="mt-4 space-y-4">
                  <!-- it is being stopping endbutton make sur eu -->
                  <template v-for="(questionState, qindex) in questionSetState.paletteItems"
                    :key="`${questionState.index}-${itemResetCounts[questionState.index] ?? 0}`">
                  <SinglePageItem v-if="questionVisibility[questionState.index]" :class="{ 'mt-4': qindex == 0 }"
                :options="$props.questions[questionState.index].options"
                :correctAnswer="$props.questions[questionState.index].correct_answer"
                :questionType="$props.questions[questionState.index].type"
                :isGradedQuestion="$props.questions[questionState.index].graded"
                :maxCharLimit="$props.questions[questionState.index].max_char_limit"
                :matrixSize="$props.questions[questionState.index].matrix_size"
                :matrixRows="$props.questions[questionState.index].matrix_rows"
                :isPortrait="isPortrait"
                :quizType="quizType"
                :hasQuizEnded="hasQuizEnded"
                :submittedAnswer="draftResponses[questionState.index]"
                :isQuestionDisabled="questionDisabledArray[questionState.index]"
                :currentQuestionIndex="questionState.index"
                :questionLabel="questionLabel(questionState.index)"
                :showFullText="showFullText"
                :questionText="$props.questions[questionState.index].text"
                :questionImage="$props.questions[questionState.index].image"
                :solutionText="($props.questions[questionState.index].solution || []).join('<br>')"
                :difficulty="$props.questions[questionState.index].metadata?.difficulty_label || $props.questions[questionState.index].metadata?.difficulty"
                :difficultyBadgeClass="$props.questions[questionState.index].metadata?.difficulty_badge_class"
                :displaySolution="displaySolution"
                :isRequiredQuestion="areAllQuestionsRequired && $props.questions[questionState.index].required !== false"
                @option-selected="questionOptionSelected"
                @subjective-answer-entered="subjectiveAnswerUpdated"
                @numerical-answer-entered="numericalAnswerUpdated"
                @matrix-option-selected="matrixOptionSelected"
                @matrix-numerical-updated="matrixNumericalUpdated"
                @matrix-subjective-updated="matrixSubjectiveUpdated"
                :data-test="`SinglePageItem-${questionState.index}`"
                :ref="`singlepageitem-${questionState.index}`"></SinglePageItem>
                  </template>
                </div>
              </div>
              <!-- Section navigation for forms paginated by question set -->
              <div
                v-if="isSetPaginationEnabled && !hasQuizEnded"
                class="flex justify-between items-center gap-2 py-8 pb-24 px-2 sm:px-4"
                data-test="sectionNavigation"
              >
                <button
                  v-if="currentSetPageIndex > 0"
                  @click="goToPreviousSet"
                  class="bg-white border border-gray-400 text-gray-700 hover:bg-gray-100 text-lg font-bold py-4 px-8 rounded-2xl shadow-xl"
                  data-test="previousSectionButton"
                >
                  Previous
                </button>
                <div v-else></div>
                <p class="text-slate-500 text-sm sm:text-base" data-test="sectionPageIndicator">
                  Section {{ currentSetPageIndex + 1 }} of {{ questionSetStates.length }}
                </p>
                <button
                  v-if="!isLastSetPage"
                  @click="goToNextSet"
                  class="bg-emerald-500 hover:bg-emerald-600 text-white text-lg font-bold py-4 px-8 rounded-2xl shadow-xl"
                  data-test="nextSectionButton"
                >
                  Next
                </button>
                <button
                  v-else
                  @click="endTest"
                  :disabled="isSessionAnswerRequestProcessing"
                  class="bg-emerald-500 hover:bg-emerald-600 text-white text-lg font-bold py-4 px-8 rounded-2xl shadow-xl disabled:opacity-50 disabled:pointer-events-none"
                  data-test="submit-button"
                >
                  Submit
                </button>
              </div>
              <!-- Submit button for non-assessment quizzes (forms/homework) -->
              <div v-else-if="!isQuizAssessment && !hasQuizEnded" class="flex justify-center py-8 pb-24">
                <button
                  @click="endTest"
                  :disabled="isSessionAnswerRequestProcessing"
                  class="bg-emerald-500 hover:bg-emerald-600 text-white text-lg font-bold py-4 px-8 rounded-2xl shadow-xl disabled:opacity-50 disabled:pointer-events-none"
                  data-test="submit-button"
                >
                  Submit
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Dims the page behind the palette; clicking it closes the palette -->
    <div v-if="isPaletteVisible" class="fixed inset-x-0 bottom-0 top-[52px] lg:top-[60px] z-50 bg-black/40"
      @click="isPaletteVisible = false" data-test="paletteBackdrop"></div>

    <!-- Palette Overlay - positioned above content -->
    <QuestionPalette v-if="isPaletteVisible" :hasQuizEnded="hasQuizEnded" :questionSetStates="questionSetStates"
      :currentQuestionIndex="currentQuestionIndex" :title="title" :subject="subject" :testFormat="testFormat"
      :maxMarks="maxMarks" :numQuestions="numQuestions" :quizTimeLimit="quizTimeLimit" :isOmrMode=true
      class="fixed right-0 top-[52px] lg:top-[60px] bottom-0 w-full max-w-md z-50 bg-white overflow-y-auto"
      @navigate="navigateToQuestion"
      data-test="questionPalette">
    </QuestionPalette>
  </div>
</template>

<script lang="ts">
import Header from "../Questions/Header.vue"
import InfoBar from "../Questions/InfoBar.vue"
import QuestionPalette from "../Questions/Palette/QuestionPalette.vue"
import SinglePageItem from "./SinglePageItem.vue"
import {
  defineComponent,
  PropType,
  reactive,
  toRefs,
  onUnmounted,
  computed,
  watch,
  ref,
  nextTick
} from "vue"
import {
  isScreenPortrait,
  isQuestionResponseComplete,
  computeQuestionVisibility
} from "@/services/Functional/Utilities";
import {
  Question,
  SubmittedResponse,
  DraftResponse,
  quizType,
  testFormat,
  QuestionSetIndexLimits,
  questionSetPalette,
  TimeLimit,
  quizTitleType
} from "@/types"
import { useToast, POSITION, TYPE } from "vue-toastification"
import { showGuidanceToast } from "@/services/Functional/GuidanceToasts";
const clonedeep = require("lodash.clonedeep");

const { v4: uuidv4 } = require('uuid');

export default defineComponent({
  name: "SinglePageModal",
  components: {
    SinglePageItem,
    Header,
    InfoBar,
    QuestionPalette
  },
  props: {
    questions: {
      required: true,
      type: Array as PropType<Question[]>
    },
    currentQuestionIndex: {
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
    quizType: {
      type: String as PropType<quizType>,
      default: "homework"
    },
    /** number shown for each question by flat position (computeQuestionLabels) */
    questionLabels: {
      type: Array as PropType<string[]>,
      default: () => []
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
    qsetIndex: {
      type: Number,
      default: 0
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
      default: null,
    },
    testFormat: {
      type: [null, String] as PropType<testFormat>,
      default: null,
    },
    singlePageHeaderText: {
      type: String,
      default: "",
    },
    maxMarks: {
      type: Number,
      required: true,
    },
    showFullText: {
      type: Boolean,
      default: false,
    },
    displaySolution: {
      type: Boolean,
      default: true,
    },
    areAllQuestionsRequired: {
      type: Boolean,
      default: false,
    },
  },
  setup(props, context) {
    const state = reactive({
      localCurrentQuestionIndex: props.currentQuestionIndex as number, // local copy of currentQuestionIndex
      localResponses: props.responses as SubmittedResponse[], // local copy of responses
      previousLocalResponses: [] as SubmittedResponse[], // local copy of previous responses to each question
      isPortrait: true,
      draftResponses: [] as DraftResponse[], // stores the options selected by the user but not yet submitted
      itemResetCounts: {} as Record<number, number>, // bumped to redraw a question whose answer was put back
      toast: useToast(),
      isDraftAnswerCleared: false, // whether the draft answer has been cleared but not yet submitted
      isPaletteVisible: false, // whether the question palette is visible
      reRenderKey: false, // a key to re-render a component
      hasEndTestBeenClickedOnce: true,
      instructionTextClass:
        "text-lg sm:text-xl text-base mx-4 m-2 leading-tight whitespace-pre-wrap text-slate-500",
      titleTextClass:
        "text-lg sm:text-xl text-base mx-4 py-2 font-medium leading-tight whitespace-pre-wrap bg-gray-100",
      currentSetPageIndex: 0, // index of the question set currently shown when forms are paginated by set
    })

    const scrollContainer = ref<HTMLElement | null>(null)

    // display warning when time remaining goes below this threshold (in minutes)
    const timeLimitWarningThreshold: number = 3

    function checkScreenOrientation() {
      state.isPortrait = isScreenPortrait()
    }

    function generateId(idx: number) {
      return uuidv4() + idx;
      // return idx; // random key string for vue component
    }

    function updateQuestionIndex(newQuestionIndex: number) {
      state.localCurrentQuestionIndex = newQuestionIndex;
    }

    watch(
      () => state.localCurrentQuestionIndex,
      (newValue) => {
        context.emit("update:currentQuestionIndex", newValue)
      }
    )

    watch(
      () => props.currentQuestionIndex,
      (newValue: Number) => {
        if (!props.hasQuizEnded && optionalLimitReachedArray.value[props.qsetIndex]) {
          showGuidanceToast(
            state.toast,
            "max-questions",
            TYPE.WARNING,
            `You have already attempted maximum allowed (${props.maxQuestionsAllowedToAttempt}) questions in current section (Q.${props.qsetIndexLimits.low + 1} - Q.${props.qsetIndexLimits.high}).

  To attempt this question, unselect an answer to another question in this section.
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
      () => state.previousLocalResponses,
      (newValue) => {
        context.emit("update:previousOmrResponses", newValue)
      },
      { deep: true }
    )

    // The player swaps in the previous response when the server refuses an answer. An item only
    // reads its answer when it is created, so redraw it: otherwise the bubble stays filled for
    // an answer that is not held.
    watch(
      () => state.localResponses.slice(),
      (responses, oldResponses) => {
        responses.forEach((response, idx) => {
          if (oldResponses[idx] == null || response === oldResponses[idx]) return;
          state.draftResponses[idx] = clonedeep(response.answer);
          state.itemResetCounts[idx] = (state.itemResetCounts[idx] ?? 0) + 1;
        });
      }
    )

    /**
       * triggered upon selecting an option in single-choice / multi-choice / matrix match
       */
    function questionOptionSelected(draftAnswer: DraftResponse, newQuestionIndex: number) {
      updateQuestionIndex(newQuestionIndex);
      if (!state.localResponses.length) return
      const clonedLocalResponse = clonedeep(state.localResponses[state.localCurrentQuestionIndex]);
      state.previousLocalResponses[newQuestionIndex] = clonedLocalResponse;
      state.localResponses[state.localCurrentQuestionIndex].answer = draftAnswer
      context.emit("submit-omr-question", newQuestionIndex); // submit answer whenever there is an update / option selected
      clearHiddenAnswers();
    }

    function clearAnswer() {
      // no clearAnswer functionality for SinglePageModal
    }

    function numericalAnswerUpdated(answer: number | null, newQuestionIndex: number) {
      updateQuestionIndex(newQuestionIndex);
      state.previousLocalResponses[newQuestionIndex] = clonedeep(state.localResponses[state.localCurrentQuestionIndex]);
      state.localResponses[state.localCurrentQuestionIndex].answer = answer
      context.emit("submit-omr-question", newQuestionIndex);
      clearHiddenAnswers();
    }

    /** update the attempt to the current question - valid for subjective questions */
    function subjectiveAnswerUpdated(answer: string, newQuestionIndex: number) {
      updateQuestionIndex(newQuestionIndex);
      state.previousLocalResponses[newQuestionIndex] = clonedeep(state.localResponses[state.localCurrentQuestionIndex]);
      state.localResponses[state.localCurrentQuestionIndex].answer = answer
      context.emit("submit-omr-question", newQuestionIndex);
      clearHiddenAnswers();
    }

    /** update matrix rating answer */
    function matrixOptionSelected(answer: Record<string, number>, newQuestionIndex: number) {
      updateQuestionIndex(newQuestionIndex);
      state.previousLocalResponses[newQuestionIndex] = clonedeep(state.localResponses[state.localCurrentQuestionIndex]);
      state.localResponses[state.localCurrentQuestionIndex].answer = answer
      context.emit("submit-omr-question", newQuestionIndex);
      clearHiddenAnswers();
    }

    /** update matrix numerical answer */
    function matrixNumericalUpdated(answer: Record<string, string> | null, newQuestionIndex: number) {
      updateQuestionIndex(newQuestionIndex);
      state.previousLocalResponses[newQuestionIndex] = clonedeep(state.localResponses[state.localCurrentQuestionIndex]);
      state.localResponses[state.localCurrentQuestionIndex].answer = answer
      context.emit("submit-omr-question", newQuestionIndex);
      clearHiddenAnswers();
    }

    /** update matrix subjective answer */
    function matrixSubjectiveUpdated(answer: Record<string, string> | null, newQuestionIndex: number) {
      updateQuestionIndex(newQuestionIndex);
      state.previousLocalResponses[newQuestionIndex] = clonedeep(state.localResponses[state.localCurrentQuestionIndex]);
      state.localResponses[state.localCurrentQuestionIndex].answer = answer
      context.emit("submit-omr-question", newQuestionIndex);
      clearHiddenAnswers();
    }

    function endTest() {
      // Forms and homework keep the original two-click toast confirmation. Assessments/OMR
      // are confirmed by the EndTestSummaryModal in Player.vue, so they emit directly.
      if (!isQuizAssessment.value && !props.hasQuizEnded && state.hasEndTestBeenClickedOnce) {
        // count only currently-visible questions, so conditionally-hidden ones don't inflate
        // the denominator (for non-conditional quizzes every question is visible => unchanged)
        const visibility = questionVisibility.value;
        let attemptedQuestions = 0;
        let totalVisibleQuestions = 0;
        props.responses.forEach((response, idx) => {
          if (!visibility[idx]) return;
          totalVisibleQuestions += 1;
          if (response.answer != null) attemptedQuestions += 1;
        });
        state.toast.success(
          `You have answered ${attemptedQuestions} out of ${totalVisibleQuestions} questions. Please verify your responses and click Submit button again to make final submission.`,
          {
            position: POSITION.TOP_CENTER,
            timeout: 5000,
            draggablePercent: 0.4
          }
        )
        state.hasEndTestBeenClickedOnce = false;
      } else {
        state.isPaletteVisible = false;
        context.emit("end-test")
      }
    }

    function endTestByTime() {
      // time is up: submit without asking, so this must not go through the summary modal
      if (!props.hasQuizEnded && isQuizAssessment.value) {
        state.isPaletteVisible = false;
        context.emit("end-test-by-time")
      }
    }

    onUnmounted(() => {
      // remove listeners
      window.removeEventListener("resize", checkScreenOrientation)
    })

    const currentQuestion = computed(
      () => props.questions[state.localCurrentQuestionIndex]
    )

    const questionType = computed(() => currentQuestion.value.type)

    const questionCorrectAnswer = computed(
      () => currentQuestion.value?.correct_answer
    )

    const isGradedQuestion = computed(() => currentQuestion.value.graded)

    // const isQuestionTypeMultiChoice = computed(
    // () => questionType.value == "multi-choice"
    // )
    // const isQuestionTypeSingleChoice = computed(
    // () => questionType.value == "single-choice"
    // )

    const isQuestionTypeSubjective = computed(
      () => questionType.value == "subjective"
    )

    const isQuestionTypeNumericalInteger = computed(
      () => questionType.value == "numerical-integer"
    )
    const isQuestionTypeNumericalFloat = computed(
      () => questionType.value == "numerical-float"
    )

    const currentQuestionResponse = computed(
      () => props.responses[state.localCurrentQuestionIndex]
    )

    const currentQuestionResponseAnswer = computed(
      () => currentQuestionResponse.value?.answer
    )

    const isAttemptValid = computed(() => {
      if (optionalLimitReachedArray.value[props.qsetIndex] && currentQuestionResponseAnswer.value == null) {
        // this cannot be answered
        return false
      }
      const currentDraftResponse = state.localResponses[state.localCurrentQuestionIndex].answer as DraftResponse;
      if (currentDraftResponse == null) {
        return false
      }
      if (isQuestionTypeSubjective.value) return currentDraftResponse != ""
      if (isQuestionTypeNumericalInteger.value || isQuestionTypeNumericalFloat.value) {
        return true
      }
      // Handle matrix questions (matrix-rating, matrix-numerical, and matrix-subjective)
      if (currentQuestion.value?.type === "matrix-rating" || currentQuestion.value?.type === "matrix-numerical" || currentQuestion.value?.type === "matrix-subjective") {
        if (typeof currentDraftResponse !== 'object' || currentDraftResponse === null || Array.isArray(currentDraftResponse)) {
          return false;
        }
        // Check if all matrix rows are filled for matrix-based questions
        const matrixRows = currentQuestion.value?.matrix_rows || [];
        if (!matrixRows || matrixRows.length === 0) {
          return false;
        }
        if (currentQuestion.value?.type === "matrix-subjective") {
          const filledRows = Object.entries(currentDraftResponse).filter(([, val]) => typeof val === "string" && val.trim() !== "");
          return filledRows.length === matrixRows.length;
        }
        const answeredRows = Object.keys(currentDraftResponse);
        return answeredRows.length === matrixRows.length;
      }
      return Array.isArray(currentDraftResponse) && currentDraftResponse.length > 0
    })

    const isQuizAssessment = computed(() => props.quizType == "assessment" || props.quizType == "omr-assessment")

    // Visibility of each question by flat position, derived from the LIVE local responses so
    // dependents appear/disappear immediately as the user answers a trigger. Single source of
    // truth is the shared evaluator; questions with no display_condition are always visible,
    // so non-conditional quizzes/forms behave exactly as before.
    const questionVisibility = computed(() =>
      computeQuestionVisibility(
        props.questions,
        state.localResponses.map((response) => response?.answer ?? null),
        props.quizType
      )
    )

    // When a trigger's answer changes so a dependent becomes hidden, null the dependent's
    // answer and push it to the server (same submit-omr-question path), so stale answers to
    // hidden questions never reach the backend / BigQuery. Visibility is transitive and
    // recomputed from current answers, so a single pass clears whole dependency chains (a
    // grand-dependent of a now-hidden trigger is already marked hidden here). draftResponses
    // is nulled too so the (v-if remounted) item shows empty if it ever reappears.
    function clearHiddenAnswers() {
      const visibility = questionVisibility.value
      props.questions.forEach((question, idx) => {
        if (visibility[idx]) return
        const response = state.localResponses[idx]
        if (response != null && response.answer != null) {
          state.previousLocalResponses[idx] = clonedeep(response)
          state.localResponses[idx].answer = null
          state.draftResponses[idx] = null
          context.emit("submit-omr-question", idx)
        }
      })
    }

    // forms with multiple question sets show one set (section) per page
    const isSetPaginationEnabled = computed(
      () => props.quizType == "form" && !props.hasQuizEnded && props.questionSetStates.length > 1
    )

    const isLastSetPage = computed(
      () => state.currentSetPageIndex >= props.questionSetStates.length - 1
    )

    function getSetIndexForQuestion(questionIndex: number) {
      return props.questionSetStates.findIndex((questionSetState) => {
        const paletteItems = questionSetState.paletteItems;
        if (!paletteItems.length) return false;
        const lowIndex = paletteItems[0].index;
        return questionIndex >= lowIndex && questionIndex < lowIndex + paletteItems.length;
      });
    }

    // falls back to position + 1 when the parent passes no labels
    function questionLabel(positionIndex: number) {
      return props.questionLabels[positionIndex] ?? String(positionIndex + 1);
    }

    function goToSet(setIndex: number) {
      state.currentSetPageIndex = setIndex;
      nextTick(() => {
        if (scrollContainer.value != null) scrollContainer.value.scrollTop = 0;
      });
    }

    function goToNextSet() {
      if (isLastSetPage.value) return;
      if (props.areAllQuestionsRequired) {
        const paletteItems = props.questionSetStates[state.currentSetPageIndex].paletteItems;
        const incompleteItem = paletteItems.find(
          (item) => props.questions[item.index].required !== false &&
            questionVisibility.value[item.index] && // hidden questions aren't required
            !isQuestionResponseComplete(
              props.questions[item.index],
              state.localResponses[item.index]?.answer ?? null
            )
        );
        if (incompleteItem != null) {
          state.toast.warning(
            `Please answer all questions in this section before continuing. Question ${questionLabel(incompleteItem.index)} is incomplete.`,
            {
              position: POSITION.TOP_CENTER,
              timeout: 5000,
              draggablePercent: 0.4
            }
          );
          const questionElement = document.querySelector(`[data-test="SinglePageItem-${incompleteItem.index}"]`);
          if (questionElement != null) questionElement.scrollIntoView({ block: "start" });
          return;
        }
      }
      goToSet(state.currentSetPageIndex + 1);
    }

    function goToPreviousSet() {
      if (state.currentSetPageIndex > 0) goToSet(state.currentSetPageIndex - 1);
    }

    // when the parent navigates to a question on another page (e.g. an unanswered
    // required question on submit), switch to that section's page and scroll to it
    watch(
      () => props.currentQuestionIndex,
      (newIndex: number) => {
        if (!isSetPaginationEnabled.value) return;
        const setIndex = getSetIndexForQuestion(newIndex);
        if (setIndex == -1 || setIndex == state.currentSetPageIndex) return;
        state.currentSetPageIndex = setIndex;
        nextTick(() => {
          const questionElement = document.querySelector(`[data-test="SinglePageItem-${newIndex}"]`);
          if (questionElement != null) questionElement.scrollIntoView({ block: "start" });
          else if (scrollContainer.value != null) scrollContainer.value.scrollTop = 0;
        });
      }
    )

    const optionalLimitReachedArray = computed(() => {
      const arr = [] as Array<Boolean>;
      props.questionSetStates.forEach((questionSetState) => {
        arr.push(false);
      });

      for (let idx = 0; idx < props.questionSetStates.length; idx++) {
        const questionSetState = props.questionSetStates[idx];
        const sizeOfState = questionSetState.paletteItems.length;

        // no optional questions in this state, limit can't be reached
        if (sizeOfState == questionSetState.maxQuestionsAllowedToAttempt) continue

        const lowQsetIndex = questionSetState.paletteItems[0].index;
        const highQsetIndex = lowQsetIndex + sizeOfState;
        let numSubmittedResponses = 0;
        for (let qindex = lowQsetIndex; qindex < highQsetIndex; qindex++) {
          const response = props.responses[qindex];
          if (response.answer != null) numSubmittedResponses += 1
        }
        if (numSubmittedResponses >= questionSetState.maxQuestionsAllowedToAttempt) arr[idx] = true;
      }

      return arr;
    })

    const questionDisabledArray = computed(() => {
      const arr = [] as Array<Boolean>;
      // instantiating array to determine if answering a question is disabled - false initially
      props.questions.forEach((question) => {
        arr.push(false);
      })

      for (let idx = 0; idx < props.questionSetStates.length; idx++) {
        if (optionalLimitReachedArray.value[idx] == true) {
          const questionSetState = props.questionSetStates[idx];
          const sizeOfState = questionSetState.paletteItems.length;
          const lowQsetIndex = questionSetState.paletteItems[0].index;
          const highQsetIndex = lowQsetIndex + sizeOfState;
          for (let qindex = lowQsetIndex; qindex < highQsetIndex; qindex++) {
            const response = props.responses[qindex];
            if (response.answer == null) arr[qindex] = true;
            // since optionalLimitReached is true, remaining questions in set can't be answered
          }
        }
      }

      return arr;
    })

    // instantiating draftResponses here -- useful when quiz is resumed
    props.responses.forEach((response) => {
      state.draftResponses.push(response.answer)
      state.previousLocalResponses.push(
        {
          _id: response._id,
          question_id: response.question_id,
          answer: response.answer,
          visited: response.visited,
          time_spent: response.time_spent,
          marked_for_review: response.marked_for_review
        }
      )
    })

    // determine the screen orientation when the item modal is created
    checkScreenOrientation()
    // add listener for screen size being changed
    window.addEventListener("resize", checkScreenOrientation)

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

    function navigateToQuestion(questionIndex: number) {
      state.localCurrentQuestionIndex = questionIndex
    }

    return {
      ...toRefs(state),
      generateId,
      updateQuestionIndex,
      questionOptionSelected,
      subjectiveAnswerUpdated,
      matrixOptionSelected,
      matrixNumericalUpdated,
      matrixSubjectiveUpdated,
      clearAnswer,
      endTest,
      endTestByTime,
      currentQuestion,
      questionType,
      questionCorrectAnswer,
      isGradedQuestion,
      currentQuestionResponseAnswer,
      isAttemptValid,
      isQuizAssessment,
      questionVisibility,
      questionLabel,
      isSetPaginationEnabled,
      isLastSetPage,
      goToNextSet,
      goToPreviousSet,
      scrollContainer,
      optionalLimitReachedArray,
      questionDisabledArray,
      numericalAnswerUpdated,
      timeLimitWarningThreshold,
      displayTimeLimitWarning,
      navigateToQuestion
    }
  },
  emits: [
    "update:currentQuestionIndex",
    "update:responses",
    "update:previousOmrResponses",
    "submit-question",
    "end-test",
    "end-test-by-time",
    "fetch-question-bucket",
    "test-warning-shown",
    "test-optional-warning-shown",
    "submit-omr-question"
  ],
});
</script>

<style>
.truncate {
  @apply whitespace-nowrap overflow-hidden overflow-ellipsis;
  max-width: 16em;
  /*(10em) Adjust this value to determine the maximum width in characters */
}

.scroll-container {
  height: 100vh;
  /* Adjust the height as per your needs */
  overflow: auto;
}
</style>
