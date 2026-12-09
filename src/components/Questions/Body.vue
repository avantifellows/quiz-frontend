<template>
  <div
    ref="mathJaxRoot"
    class="question-scroll flex h-full overflow-y-auto"
    :class="{ 'bg-gray-50': isPaletteVisible }"
  >
    <div class="question-scroll overflow-y-auto flex flex-col w-full">
      <!-- context strip: test name + student ID; scrolls away with the question
           (homework / forms show the same strip in InfoBar instead) -->
      <div
        v-if="showContextStrip && isQuizAssessment && (title || displayUserId)"
        class="flex items-center gap-3 px-4 lg:px-8 py-2 bg-gray-50 border-b border-gray-200 text-[13px] lg:text-sm leading-[18px]"
        data-test="context-strip"
      >
        <span v-if="title" class="flex-1 min-w-0 overflow-hidden text-ellipsis whitespace-nowrap font-medium text-gray-700" :title="title" data-test="test-name">{{ title }}</span>
        <span v-if="displayUserId" class="flex-none ml-auto font-semibold text-gray-900 tabular-nums whitespace-nowrap" data-test="user-id">ID: {{ displayUserId }}</span>
      </div>
      <!-- question content: capped and centred so lines stay readable on wide screens (like OMR) -->
      <div class="w-full max-w-4xl mx-auto">
      <!-- question meta, as in NTA's practice app:
             Q1 · Physics                 [STATUS]
             Single Choice
           One status chip on the right (marking for review clears the answer, so a question is
           only ever one of marked / answered / not answered). Homework shows the total instead. -->
      <div class="mx-6 md:mx-10 px-4 pt-4">
        <div class="flex items-center justify-between gap-3">
          <p
            class="m-0 min-w-0 flex items-baseline gap-1.5 text-base lg:text-lg leading-tight overflow-hidden"
            data-test="question-index-type"
          >
            <span class="flex-none font-bold text-gray-900" data-test="question-number">Q{{ currentQuestionIndex + 1 }}</span>
            <template v-if="questionSectionLabel">
              <span class="flex-none text-gray-400" aria-hidden="true">·</span>
              <span
                class="min-w-0 overflow-hidden text-ellipsis whitespace-nowrap font-semibold text-gray-900"
                data-test="question-subject-section"
                v-html="questionSectionLabel"
              ></span>
            </template>
          </p>
          <span
            v-if="isQuizAssessment && !hasQuizEnded && !isSessionAnswerRequestProcessing"
            :class="[statusPillClass, questionStatus.class]"
            data-test="question-status"
          >{{ questionStatus.label }}</span>
          <span
            v-else-if="!isQuizAssessment && !questionSectionLabel"
            class="flex-none text-[13px] text-gray-500"
            data-test="question-total"
          >Total Questions: {{ numQuestions }}</span>
        </div>
        <p class="m-0 mt-1 text-[13px] lg:text-sm text-gray-500" data-test="question-type">{{ questionTypeLabel }}</p>
      </div>
      <!-- question text -->
      <div class="mx-6 md:mx-10" v-bind="isQuizAssessment && !hasQuizEnded ? { inert: true } : {}">
        <div :class="questionTextClass" data-test="text">
          <span v-html="text"></span>
          <span v-if="isRequiredQuestion" class="ml-1 text-red-600" aria-label="Required question">*</span>
        </div>
      </div>
      <div :class="orientationClass">
        <!-- loading spinner when question image is loading -->
        <div
          :class="questionImageAreaClass"
          class="flex justify-center"
          v-if="isImageLoading"
        >
          <BaseIcon
            name="spinner-solid"
            iconClass="animate-spin h-4 w-4 object-scale-down"
          />
        </div>
        <!-- question image container -->
        <div :class="questionImageContainerClass" v-if="isQuestionImagePresent" v-bind="isQuizAssessment && !hasQuizEnded ? { inert: true } : {}">
          <img
            :src="imageData.url"
            class="object-contain h-full w-full"
            :alt="imageData.alt_text"
            @load="stopImageLoading"
            ref="questionImage"
            :class="{ invisible: isImageLoading }"
          />
        </div>
        <!-- option container -->
        <div
          v-if="areOptionsVisible"
          class="flex"
          :class="answerContainerClass"
          data-test="optionContainer"
        >
          <ul class="w-full">
            <li class="list-none space-y-1 flex flex-col">
              <div
                v-for="(option, optionIndex) in options"
                :key="optionIndex"
                :class="[optionBackgroundClass(optionIndex), optionTextClass]"
                :data-test="`optionContainer-${optionIndex}`"
              >
                <!-- each option is defined here -->
                <!-- adding <label> so that touch input is just not limited to the radio/checkbox button -->
                <label :class="labelClass(option)">
                  <!-- understand the meaning of the attributes here:
                    https://www.w3schools.com/tags/att_input_type_radio.asp -->

                  <input
                    :type="optionInputType"
                    name="option"
                    class="place-self-center text-primary focus:ring-0 disabled:cursor-not-allowed"
                    style="box-shadow: none"
                    @click="selectOption(optionIndex)"
                    :checked="isOptionMarked(optionIndex)"
                    :disabled="isAnswerDisabled"
                    :data-test="`optionSelector-${optionIndex}`"
                  />
                  <div
                    v-html="option.text"
                    class="ml-2 h-full place-self-center text-base sm:text-lg"
                    :data-test="`option-${optionIndex}`"
                    v-bind="isQuizAssessment && !hasQuizEnded ? { inert: true } : {}"
                  ></div>
                </label>
              </div>
            </li>
          </ul>
        </div>
        <!-- subjective question answer -->
        <div
          v-if="isQuestionTypeSubjective"
          class="flex flex-col"
          :class="answerContainerClass"
          data-test="subjectiveAnswerContainer"
        >
          <!-- input area for the answer -->
          <Textarea
            v-model:value="subjectiveAnswer"
            class="px-2 w-full"
            :boxStyling="subjectiveAnswerBoxStyling"
            placeholder="Enter your answer here"
            :isDisabled="isAnswerDisabled"
            :maxHeightLimit="250"
            @beforeinput="preventKeypressIfApplicable"
            data-test="subjectiveAnswer"
          ></Textarea>
          <!-- character limit -->
          <div
            class="flex items-end px-6 mt-2"
            v-if="hasCharLimit && !isAnswerSubmitted"
            data-test="charLimitContainer"
          >
            <p
              class="text-sm sm:text-base lg:text-lg font-bold"
              :class="maxCharLimitClass"
              data-test="charLimit"
            >
              {{ charactersLeft }} characters left
            </p>
          </div>
          <!-- answer display -->
          <div
            v-if="hasQuizEnded && !isFormQuiz"
            class="px-2 text-lg mt-2"
            data-test="subjectiveCorrectAnswer"
          >
            Correct Answer: {{ correctAnswer }}
          </div>
        </div>
        <!-- Numerical question answer -->
        <div
          v-if="isQuestionTypeNumericalFloat || isQuestionTypeNumericalInteger"
          class="flex flex-col"
          :class="answerContainerClass"
          data-test="numericalAnswerContainer"
        >
          <!-- input area for the answer -->
          <Textarea
            v-model:value="numericalAnswer"
            class="px-2 w-full text-base"
            :boxStyling="numericalAnswerBoxStyling"
            placeholder="Enter your answer here. Numbers only."
            :inputMode="getInputMode"
            :isDisabled="isAnswerDisabled"
            :maxHeightLimit="50"
            :sanitizeValue="sanitizeNumericalInput"
            @beforeinput="preventKeypressIfApplicable"
            data-test="numericalAnswer"
          ></Textarea>
          <!-- answer display -->
          <div
            v-if="hasQuizEnded && !isFormQuiz"
            class="px-2 text-lg mt-2"
            data-test="numericalCorrectAnswer"
          >
            Correct Answer: {{ correctAnswer }}
          </div>
        </div>
        <!-- Matrix match answer -->
        <div
          v-if="isQuestionTypeMatrixMatch"
          class="flex flex-col items-center"
          :class="answerContainerClass"
          data-test="matrixMatchContainer"
        >
          <ul class="max-w-screen-md w-full">
            <li class="list-none space-y-1 flex flex-col">
              <!-- Create the matrix match table -->
              <table class="border-collapse border border-gray-200 mx-auto">
                <thead>
                  <tr>
                    <th></th>
                    <th
                      v-for="(column, columnIndex) in $props.matrixSize?.[1] ||
                      5"
                      :key="columnIndex"
                      class="border border-gray-200 text-center"
                    >
                      {{ getColumnLabel(columnIndex) }}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr
                    v-for="(row, rowIndex) in $props.matrixSize?.[0] || 4"
                    :key="rowIndex"
                  >
                    <td class="border border-gray-200 text-center">
                      {{ getRowLabel(rowIndex) }}
                    </td>
                    <td
                      v-for="(column, columnIndex) in $props.matrixSize?.[1] ||
                      5"
                      :key="columnIndex"
                      class="border border-gray-200 text-center"
                    >
                      <div
                        :class="
                          optionBackgroundClass(
                            convertMatrixMatchOptionToString(
                              rowIndex,
                              columnIndex
                            )
                          )
                        "
                      >
                        <input
                          type="checkbox"
                          :id="`${rowIndex}-${columnIndex}`"
                          :name="`${rowIndex}-${columnIndex}`"
                          :value="`${columnIndex}`"
                          class="mx-auto text-primary focus:ring-0 disabled:cursor-not-allowed"
                          :disabled="isAnswerDisabled"
                          :class="
                            optionBackgroundClass(
                              convertMatrixMatchOptionToString(
                                rowIndex,
                                columnIndex
                              )
                            )
                          "
                          style="box-shadow: none"
                          @click="
                            selectOption(
                              convertMatrixMatchOptionToString(
                                rowIndex,
                                columnIndex
                              )
                            )
                          "
                          :checked="
                            isMatrixMatchOptionMarked(
                              convertMatrixMatchOptionToString(
                                rowIndex,
                                columnIndex
                              )
                            )
                          "
                          :data-test="`matrixMatchSelector-${rowIndex}-${columnIndex}`"
                        />
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </li>
          </ul>
          <!-- answer display -->
          <div
            v-if="hasQuizEnded && !isFormQuiz"
            class="px-2 text-lg mt-2"
            data-test="matrixMatchCorrectAnswer"
          >
            Correct Answer: {{ correctAnswer }}
          </div>
        </div>
        <!-- Matrix rating answer -->
        <div
          v-if="isQuestionTypeMatrixRating"
          class="flex flex-col items-center"
          :class="answerContainerClass"
          data-test="matrixRatingContainer"
        >
          <div v-if="isSingleRowMatrixRating" class="w-full px-1 py-2 sm:px-2">
            <div class="mx-auto max-w-screen-sm">
              <div class="flex items-end justify-center gap-2 sm:gap-4">
                <span class="mb-1 w-[4.75rem] shrink-0 whitespace-nowrap text-right text-[11px] font-medium leading-snug text-gray-600 sm:w-32 sm:text-sm md:w-40" v-html="firstMatrixRatingLabel"></span>
                <div class="grid w-36 shrink-0 gap-1 sm:w-auto sm:flex-1 sm:gap-3" :style="matrixRatingGridStyle">
                  <div
                    v-for="(option, optionIndex) in options"
                    :key="`single-row-matrix-rating-${optionIndex}`"
                    class="flex min-w-0 flex-col items-center"
                  >
                    <div class="mb-2 text-sm font-semibold text-gray-700">
                      {{ optionIndex + 1 }}
                    </div>
                    <input
                      type="radio"
                      :name="`matrix-rating-single-${currentQuestionIndex}`"
                      :value="optionIndex"
                      class="h-5 w-5 text-primary focus:ring-0 disabled:cursor-not-allowed"
                      :disabled="isAnswerDisabled"
                      style="box-shadow: none"
                      @click="selectMatrixOption(singleRowMatrixRatingKey, optionIndex)"
                      :checked="isMatrixRatingOptionSelected(singleRowMatrixRatingKey, optionIndex)"
                      :data-test="`matrixRatingSelector-0-${optionIndex}`"
                    />
                  </div>
                </div>
                <span class="mb-1 w-[4.75rem] shrink-0 whitespace-nowrap text-left text-[11px] font-medium leading-snug text-gray-600 sm:w-32 sm:text-sm md:w-40" v-html="lastMatrixRatingLabel"></span>
              </div>
            </div>
          </div>
          <div v-else class="max-w-screen-md w-full">
            <div class="hidden md:block overflow-x-auto">
              <table class="border-collapse border border-gray-200 mx-auto w-full table-fixed">
                <thead>
                  <tr>
                    <th class="border border-gray-200 text-left p-2 bg-gray-50 align-top whitespace-normal break-words">
                      Item
                    </th>
                    <th
                      v-for="(option, optionIndex) in options"
                      :key="optionIndex"
                      class="border border-gray-200 p-2 bg-gray-50 text-sm text-center align-top whitespace-normal break-words"
                    >
                      <span v-html="option.text"></span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr
                    v-for="(row, rowIndex) in matrixRows"
                    :key="rowIndex"
                  >
                    <td class="border border-gray-200 p-2 font-medium align-top whitespace-normal break-words">
                      {{ row }}
                    </td>
                    <td
                      v-for="(option, optionIndex) in options"
                      :key="optionIndex"
                      class="border border-gray-200 text-center p-2 align-top whitespace-normal break-words"
                    >
                      <input
                        type="radio"
                        :name="`matrix-rating-${rowIndex}`"
                        :value="optionIndex"
                        class="text-primary focus:ring-0 disabled:cursor-not-allowed"
                        :disabled="isAnswerDisabled"
                        style="box-shadow: none"
                        @click="selectMatrixOption(row, optionIndex)"
                        :checked="isMatrixRatingOptionSelected(row, optionIndex)"
                        :data-test="`matrixRatingSelector-${rowIndex}-${optionIndex}`"
                      />
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div class="md:hidden space-y-4">
              <div
                v-for="(row, rowIndex) in matrixRows"
                :key="`mobile-matrix-rating-${rowIndex}`"
                class="border border-gray-200 rounded-lg bg-white shadow-sm p-3"
              >
                <p class="font-medium text-sm break-words">
                  {{ row }}
                </p>
                <div class="mt-3 space-y-2">
                  <label
                    v-for="(option, optionIndex) in options"
                    :key="`mobile-matrix-rating-${rowIndex}-${optionIndex}`"
                    class="flex items-start gap-2"
                  >
                    <input
                      type="radio"
                      :name="`matrix-rating-${rowIndex}`"
                      :value="optionIndex"
                      class="mt-1 text-primary focus:ring-0 disabled:cursor-not-allowed"
                      :disabled="isAnswerDisabled"
                      style="box-shadow: none"
                      @click="selectMatrixOption(row, optionIndex)"
                      :checked="isMatrixRatingOptionSelected(row, optionIndex)"
                      :data-test="`matrixRatingSelector-${rowIndex}-${optionIndex}`"
                    />
                    <span class="text-sm leading-relaxed break-words" v-html="option.text"></span>
                  </label>
                </div>
              </div>
            </div>
          </div>
          <!-- answer display -->
          <div
            v-if="hasQuizEnded && !isFormQuiz"
            class="px-2 text-lg mt-2"
            data-test="matrixRatingCorrectAnswer"
          >
            Correct Answer: {{ JSON.stringify(correctAnswer) }}
          </div>
        </div>
        <!-- Matrix numerical answer -->
        <div
          v-if="isQuestionTypeMatrixNumerical"
          class="flex flex-col items-center"
          :class="answerContainerClass"
          data-test="matrixNumericalContainer"
        >
          <div class="max-w-screen-md w-full">
            <div class="hidden md:block overflow-x-auto">
              <table class="border-collapse border border-gray-200 mx-auto w-full table-fixed">
                <thead>
                  <tr>
                    <th class="border border-gray-200 text-left p-2 bg-gray-50 align-top whitespace-normal break-words">
                      Item
                    </th>
                    <th class="border border-gray-200 text-center p-2 bg-gray-50 align-top whitespace-normal break-words">
                      Value
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr
                    v-for="(row, rowIndex) in matrixRows"
                    :key="rowIndex"
                  >
                    <td class="border border-gray-200 p-2 font-medium align-top whitespace-normal break-words">
                      {{ row }}
                    </td>
                    <td class="border border-gray-200 p-2 whitespace-normal break-words">
                      <input
                        type="number"
                        inputmode="numeric"
                        pattern="[0-9]*"
                        min="0"
                        max="100"
                        maxlength="3"
                        :placeholder="`Enter value for ${row}`"
                        class="w-full px-2 py-1 border rounded text-center focus:border-primary focus:ring-primary disabled:cursor-not-allowed disabled:bg-gray-100 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                        :disabled="isAnswerDisabled"
                        :value="getMatrixNumericalValue(row)"
                        @input="updateMatrixNumericalValue(row, $event)"
                        @keypress="validateMatrixNumericalInput"
                        :data-test="`matrixNumericalInput-${rowIndex}`"
                      />
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div class="md:hidden space-y-4">
              <div
                v-for="(row, rowIndex) in matrixRows"
                :key="`mobile-matrix-numerical-${rowIndex}`"
                class="border border-gray-200 rounded-lg bg-white shadow-sm p-3"
              >
                <p class="font-medium text-sm break-words">
                  {{ row }}
                </p>
                <input
                  type="number"
                  inputmode="numeric"
                  pattern="[0-9]*"
                  min="0"
                  max="100"
                  maxlength="3"
                  :placeholder="`Enter value for ${row}`"
                  class="mt-2 w-full px-2 py-1 border rounded focus:border-primary focus:ring-primary disabled:cursor-not-allowed disabled:bg-gray-100 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  :disabled="isAnswerDisabled"
                  :value="getMatrixNumericalValue(row)"
                  @input="updateMatrixNumericalValue(row, $event)"
                  @keypress="validateMatrixNumericalInput"
                  :data-test="`matrixNumericalInput-${rowIndex}`"
                />
              </div>
            </div>
          </div>
          <!-- answer display -->
          <div
            v-if="hasQuizEnded && !isFormQuiz"
            class="px-2 text-lg mt-2"
            data-test="matrixNumericalCorrectAnswer"
          >
            Correct Answer: {{ JSON.stringify(correctAnswer) }}
          </div>
        </div>
        <!-- Matrix subjective answer -->
        <div
          v-if="isQuestionTypeMatrixSubjective"
          class="flex flex-col items-center"
          :class="answerContainerClass"
          data-test="matrixSubjectiveContainer"
        >
          <div class="max-w-screen-md w-full">
            <div class="hidden md:block overflow-x-auto">
              <table class="border-collapse border border-gray-200 mx-auto w-full table-fixed">
                <thead>
                  <tr>
                    <th class="border border-gray-200 text-left p-2 bg-gray-50 align-top whitespace-normal break-words">
                      Item
                    </th>
                    <th class="border border-gray-200 text-left p-2 bg-gray-50 align-top whitespace-normal break-words">
                      Response
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr
                    v-for="(row, rowIndex) in matrixRows"
                    :key="rowIndex"
                  >
                    <td class="border border-gray-200 p-2 font-medium align-top whitespace-normal break-words">
                      {{ row }}
                    </td>
                    <td class="border border-gray-200 p-2 align-top whitespace-normal break-words">
                      <textarea
                        rows="2"
                        :placeholder="`Enter response for ${row}`"
                        class="w-full px-2 py-1 border rounded focus:border-primary focus:ring-primary disabled:cursor-not-allowed disabled:bg-gray-100"
                        :disabled="isAnswerDisabled"
                        :value="getMatrixSubjectiveValue(row)"
                        @input="updateMatrixSubjectiveValue(row, $event)"
                        :data-test="`matrixSubjectiveInput-${rowIndex}`"
                      ></textarea>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div class="md:hidden space-y-4">
              <div
                v-for="(row, rowIndex) in matrixRows"
                :key="`mobile-matrix-subjective-${rowIndex}`"
                class="border border-gray-200 rounded-lg bg-white shadow-sm p-3"
              >
                <p class="font-medium text-sm break-words">
                  {{ row }}
                </p>
                <textarea
                  rows="3"
                  :placeholder="`Enter response for ${row}`"
                  class="mt-2 w-full px-2 py-1 border rounded focus:border-primary focus:ring-primary disabled:cursor-not-allowed disabled:bg-gray-100"
                  :disabled="isAnswerDisabled"
                  :value="getMatrixSubjectiveValue(row)"
                  @input="updateMatrixSubjectiveValue(row, $event)"
                  :data-test="`matrixSubjectiveInput-${rowIndex}`"
                ></textarea>
              </div>
            </div>
          </div>
        </div>
      </div>
      <!-- difficulty badge (shown only when quiz has ended) -->
      <div class="mx-6 md:mx-10 pt-4" v-if="$props.difficulty && $props.hasQuizEnded">
        <span class="text-lg font-bold mb-2 inline-block mr-2">Difficulty:</span>
        <span :class="$props.difficultyBadgeClass" data-test="difficulty-badge">{{ $props.difficulty }}</span>
      </div>
      <!-- Solution container -->
      <div
        v-if="
          ((!isQuizAssessment && $props.isAnswerSubmitted) || hasQuizEnded) &&
          $props.displaySolution &&
          isSolutionTextPresent
        "
        class="mx-6 md:mx-10 py-4"
      >
        <p class="text-lg base:text-lg font-bold">Solution:</p>
        <p
          :class="solutionTextClass"
          data-test="solution-text"
          v-html="solutionText"
        ></p>
      </div>
      </div>
    </div>
  </div>
</template>

<script lang="ts">
import Textarea from "../UI/Text/Textarea.vue";
import {
  defineComponent,
  reactive,
  toRefs,
  computed,
  watch,
  PropType,
  onMounted,
  onUpdated,
  ref,
} from "vue";
import BaseIcon from "../UI/Icons/BaseIcon.vue";
import { queueMathJaxTypeset } from "@/services/Functional/MathJax";
import {
  isMinusSignMisplaced,
  numericalAnswerValue,
  sanitizeNumericalAnswer,
} from "@/services/Functional/Utilities";
import {
  quizType,
  questionSetPalette,
  questionType,
  questionTypeHeaderText,
  quizTitleType,
  testFormat,
  TimeLimit,
} from "@/types";

const MAX_LENGTH_NUMERICAL_CHARACTERS: number = 10; // max length of characters in numerical answer textbox

export default defineComponent({
  components: {
    BaseIcon,
    Textarea,
  },
  props: {
    text: {
      default: "",
      type: String,
    },
    solutionText: {
      default: "",
      type: String,
    },
    options: {
      default: () => [],
      type: Array,
    },
    correctAnswer: {
      default: null,
      type: [String, Number, Array, Object],
    },
    /** answer for the question which has been submitted */
    submittedAnswer: {
      default: null,
      type: [String, Number, Array, Object],
    },
    /** answer for the question which has been entered but not submitted */
    draftAnswer: {
      default: null,
      type: [String, Number, Array, Object],
    },
    isAnswerSubmitted: {
      default: false,
      type: Boolean,
    },
    isMarkedForReview: {
      default: false,
      type: Boolean,
    },
    isSessionAnswerRequestProcessing: {
      default: false,
      type: Boolean,
    },
    questionType: {
      default: questionType.SINGLE_CHOICE,
      type: String as PropType<questionType>,
    },
    /** the character limit to be used if present */
    maxCharLimit: {
      default: -1,
      type: Number,
    },
    /** matrix size for matrix match question */
    matrixSize: {
      default: () => [4, 5],
      type: Array,
    },
    /** matrix rows for matrix rating/numerical questions */
    matrixRows: {
      default: () => [],
      type: Array,
    },
    /** data of the image to be shown on a question. Contains URL and alt_text */
    imageData: {
      default: null,
      type: Object,
    },
    displaySolution: {
      default: true,
      type: Boolean,
    },
    /** difficulty level label for the question: Easy / Medium / Hard */
    difficulty: {
      default: null,
      type: String,
    },
    /** optional precomputed badge class for difficulty */
    difficultyBadgeClass: {
      default: null,
      type: String,
    },
    isPortrait: {
      default: false,
      type: Boolean,
    },
    isGradedQuestion: {
      default: true,
      type: Boolean,
    },
    quizType: {
      type: String as PropType<quizType>,
      default: "homework",
    },
    hasQuizEnded: {
      type: Boolean,
      default: false,
    },
    /** whether the user has attempted all available questions
     * based on question set's optional limit
     */
    optionalLimitReached: {
      type: Boolean,
      default: false,
    },
    /** whether the draft answer has been cleared but not yet submitted */
    isDraftAnswerCleared: {
      default: false,
      type: Boolean,
    },
    /** whether the question palette is visible */
    /** false when QuestionModal draws the strip itself, above the docked palette layout */
    showContextStrip: {
      type: Boolean,
      default: true,
    },
    isPaletteVisible: {
      type: Boolean,
      default: false,
    },
    questionSetStates: {
      type: Array as PropType<questionSetPalette[]>,
      default: () => [],
    },
    currentQuestionIndex: {
      type: Number,
      default: 0,
    },
    questionSetTitle: {
      type: String,
      default: "",
    },
    title: {
      type: [null, String] as PropType<quizTitleType>,
      required: true,
    },
    /** student's user id / display id, shown in the context strip (assessment) */
    userId: {
      type: String,
      default: "",
    },
    displayId: {
      type: String,
      default: "",
    },
    subject: {
      type: String,
      required: true,
    },
    numQuestions: {
      type: Number,
      required: true,
    },
    maxMarks: {
      type: Number,
      required: true,
    },
    quizTimeLimit: {
      type: (Object as PropType<TimeLimit>) || null,
      default: null,
    },
    testFormat: {
      type: [null, String] as PropType<testFormat>,
      default: null,
    },
    isRequiredQuestion: {
      type: Boolean,
      default: false,
    },
  },
  setup(props, context) {
    const mathJaxRoot = ref<HTMLElement | null>(null);
    const isQuizAssessment = computed(() => props.quizType == "assessment");
    const isFormQuiz = computed(() => props.quizType == "form");
    const state = reactive({
      statusPillClass:
        "flex-none inline-block px-2 py-0.5 rounded-full ring-1 ring-inset text-[10px] sm:text-[11px] font-semibold tracking-wide leading-4 whitespace-nowrap",
      isImageLoading: false,
      // set containing the question types in which options are present
      questionTypesWithOptions: new Set([
        questionType.SINGLE_CHOICE,
        questionType.MULTI_CHOICE,
      ]),
      nonGradedAnswerClass: "bg-gray-200",
      correctOptionClass: "text-white bg-green-500 border rounded-md",
      skippedCorrectOptionClass: "border-4 border-green-500 rounded-md",
      wrongOptionClass: "text-white bg-red-500 border rounded-md",
      questionHeaderTextClass:
        "text-lg md:text-xl lg:text-2xl mx-4 m-2 text-center leading-tight whitespace-pre-wrap",
      // <!-- questionHeaderPrefix shows the question index no. and the type of question -->
      questionHeaderPrefixClass:
        "m-0 text-[15px] lg:text-base font-bold text-gray-900 leading-tight",
      // <!-- questionHeaderSuffix shows the subject and section no. of question -->
      questionHeaderSuffixClass:
        "m-0 min-w-0 overflow-hidden text-ellipsis whitespace-nowrap px-2 py-[3px] rounded-md bg-orange-100 text-orange-800 text-[13px] font-bold leading-tight",
      questionTextClass:
        "text-lg base:text-lg lg:text-xl mx-4 mt-3 m-2 font-bold leading-tight whitespace-pre-wrap",
      solutionTextClass:
        "p-2 text-base base:text-lg lg:text-xl mx-2 whitespace-pre-wrap",
      optionTextClass:
        "p-2 text-base base:text-lg lg:text-xl border rounded-md mx-2 whitespace-pre-wrap",
      subjectiveAnswer: null as string | null, // holds the answer to the subjective question
      numericalAnswer: null as number | null, // holds the answer to the numerical question
    });

    const questionTypeHeaderMapping = new Map<string, string>([
      [questionType.SINGLE_CHOICE, questionTypeHeaderText.SINGLE_CHOICE],
      [questionType.MULTI_CHOICE, questionTypeHeaderText.MULTI_CHOICE],
      [
        questionType.NUMERICAL_INTEGER,
        questionTypeHeaderText.NUMERICAL_INTEGER,
      ],
      [questionType.NUMERICAL_FLOAT, questionTypeHeaderText.NUMERICAL_FLOAT],
      [questionType.SUBJECTIVE, questionTypeHeaderText.SUBJECTIVE],
      [questionType.MATRIX_MATCH, questionTypeHeaderText.MATRIX_MATCH],
      [questionType.MATRIX_RATING, questionTypeHeaderText.MATRIX_RATING],
      [questionType.MATRIX_NUMERICAL, questionTypeHeaderText.MATRIX_NUMERICAL],
      [questionType.MATRIX_SUBJECTIVE, questionTypeHeaderText.MATRIX_SUBJECTIVE],
    ]);

    /** stop the loading spinner when the image has been loaded **/
    function stopImageLoading() {
      state.isImageLoading = false;
    }

    /**
     * returns the background class for an option
     *
     * handles the 5 different cases:
     * - the given option has not been selected
     * - question is graded and given option is the right answer
     * - question is graded and given option is the wrong answer
     * - question is graded and no option is given (skipped)
     * - question is non-graded and the given option has been selected
     * @param {Number | String} answer - index of the option or string (in case of matrix match)
     */
    function optionBackgroundClass(answer: number | string) {
      // note that, for single/multi choice, option's index is the answer
      if (
        (!props.isAnswerSubmitted && !props.hasQuizEnded) || // before quiz has ended, if answer isn't submitted
        props.isDraftAnswerCleared ||
        typeof props.correctAnswer == "string" || // check for typescript
        typeof props.submittedAnswer == "string" || // check for typescript
        typeof props.correctAnswer == "number" || // check for typescript
        typeof props.submittedAnswer == "number" // check for typescript
      ) {
        return;
      }

      // When answers are intentionally hidden (e.g. homework base payload), correctAnswer can be null.
      // Guard against calling `.indexOf` on null / non-array values.
      if (!Array.isArray(props.correctAnswer)) {
        return;
      }
      if (props.submittedAnswer != null && !Array.isArray(props.submittedAnswer)) {
        return;
      }

      if (
        (!isQuizAssessment.value || props.hasQuizEnded) && // display colors if its a homework or if its assessment and quiz ended
        props.isGradedQuestion &&
        props.correctAnswer.indexOf(answer) != -1
      ) {
        if (
          props.submittedAnswer != null &&
          props.submittedAnswer.indexOf(answer) != -1
        ) {
          // if both correct and submitted option
          return state.correctOptionClass;
        }
        // if correct but not in submitted option
        return state.skippedCorrectOptionClass;
      }
      if (
        (!isQuizAssessment.value || props.hasQuizEnded) &&
        props.submittedAnswer != null &&
        props.submittedAnswer.indexOf(answer) != -1
      ) {
        if (!props.isGradedQuestion) return state.nonGradedAnswerClass;
        return state.wrongOptionClass;
      }
    }

    // whether the given option index should be marked selected
    function isOptionMarked(optionIndex: Number) {
      return (
        props.draftAnswer != null &&
        typeof props.draftAnswer != "string" &&
        typeof props.draftAnswer != "number" &&
        props.draftAnswer.indexOf(optionIndex) != -1
      );
    }

    function getRowLabel(rowIndex: number) {
      return "ABCDEFGHIJ"[rowIndex]; // assume max rows = 10
    }

    function getColumnLabel(columnIndex: number) {
      return "PQRSTUVWXYZ"[columnIndex]; // assume max cols = 11
    }

    function convertMatrixMatchOptionToString(
      rowIndex: number,
      columnIndex: number
    ) {
      const rowLetter = getRowLabel(rowIndex);
      const colLetter = getColumnLabel(columnIndex);
      return rowLetter + colLetter;
    }

    function isMatrixMatchOptionMarked(matrixMatchAnswer: string) {
      return (
        props.draftAnswer != null &&
        typeof props.draftAnswer != "string" &&
        typeof props.draftAnswer != "number" &&
        props.draftAnswer.indexOf(matrixMatchAnswer) != -1
      );
    }

    function selectOption(answer: number | string) {
      context.emit("option-selected", answer);
    }

    function matrixRatingAnswerKey(row: string) {
      return row && row.trim() ? row : "__default__";
    }

    function selectMatrixOption(row: string, optionIndex: number) {
      context.emit("matrix-option-selected", matrixRatingAnswerKey(row), optionIndex);
    }

    function isMatrixRatingOptionSelected(row: string, optionIndex: number) {
      if (props.draftAnswer && typeof props.draftAnswer === 'object' && !Array.isArray(props.draftAnswer)) {
        return props.draftAnswer[matrixRatingAnswerKey(row)] === optionIndex;
      }
      return false;
    }

    function getMatrixNumericalValue(row: string) {
      if (props.draftAnswer && typeof props.draftAnswer === 'object' && !Array.isArray(props.draftAnswer)) {
        return props.draftAnswer[row] || '';
      }
      return '';
    }

    function getMatrixSubjectiveValue(row: string) {
      if (
        props.draftAnswer &&
        typeof props.draftAnswer === "object" &&
        !Array.isArray(props.draftAnswer)
      ) {
        const value = props.draftAnswer[row];
        if (typeof value === "string") {
          return value;
        }
      }
      return "";
    }

    function updateMatrixNumericalValue(row: string, event: Event) {
      const target = event.target as HTMLInputElement;
      let value = target.value;

      // Limit to 3 digits and max value 100
      if (value && value.length > 3) {
        value = value.slice(0, 3);
        target.value = value;
      }

      // Check numeric value for validation but preserve string format
      if (value && Number(value) > 100) {
        target.value = "100";
        value = "100";
      }

      // Emit the string value to preserve leading zeros (like "00")
      const finalValue = value === "" ? null : value;
      context.emit("matrix-numerical-updated", row, finalValue);
    }

    function updateMatrixSubjectiveValue(row: string, event: Event) {
      const target = event.target as HTMLTextAreaElement;
      const value = target.value;
      const finalValue = value.trim() === "" ? null : value;
      context.emit("matrix-subjective-updated", row, finalValue);
    }

    function validateMatrixNumericalInput(event: KeyboardEvent) {
      const target = event.target as HTMLInputElement;
      const char = String.fromCharCode(event.which);

      // Only allow numbers
      if (!/[0-9]/.test(char)) {
        event.preventDefault();
        return;
      }

      // Limit to 3 digits
      if (target.value.length >= 3) {
        event.preventDefault();
        return;
      }

      // Check if resulting value would exceed 100
      const newValue = target.value + char;
      if (Number(newValue) > 100) {
        event.preventDefault();
      }
    }

    function labelClass(optionText: String) {
      return [{ "h-4 sm:h-5": optionText == "" }, "flex content-center"];
    }

    function startImageLoading() {
      state.isImageLoading = true;
    }

    function doesNumberContainDecimal(x: Number | null) {
      return String(x).includes(".");
    }

    function doNumericalCharactersExceedLimit(x: Number | null) {
      return String(x).length >= MAX_LENGTH_NUMERICAL_CHARACTERS;
    }

    // cleans whatever the keypad inserted past preventKeypressIfApplicable
    function sanitizeNumericalInput(value: string) {
      return sanitizeNumericalAnswer(
        value,
        isQuestionTypeNumericalFloat.value,
        MAX_LENGTH_NUMERICAL_CHARACTERS
      );
    }

    // a "-" is only allowed as the first character of a numerical answer
    function isMinusSignMisplacedInAnswer(event: InputEvent) {
      const answerBox = event.target as HTMLTextAreaElement | null;
      const answerLength = String(state.numericalAnswer ?? "").length;
      return isMinusSignMisplaced(
        state.numericalAnswer,
        event.data as string,
        answerBox?.selectionStart ?? answerLength,
        answerBox?.selectionEnd ?? answerLength
      );
    }

    function preventKeypressIfApplicable(event: InputEvent) {
      function showErrorNotification(message: string) {
        const existingNotification = document.querySelector(
          ".error-notification"
        );
        if (existingNotification) {
          existingNotification.remove();
        }
        const notification = document.createElement("div");
        notification.className = "error-notification";
        notification.innerText = message;

        // Styling the notification
        Object.assign(notification.style, {
          position: "fixed",
          bottom: "90px", // Adjusted distance from the bottom to avoid UI elements
          left: "50%",
          transform: "translateX(-70%)", // Center horizontally
          backgroundColor: "#f44336",
          color: "white",
          padding: "10px",
          borderRadius: "5px",
          boxShadow: "0 2px 10px rgba(0,0,0,0.2)",
          zIndex: 1000,
          maxWidth: "90%", // Ensure it does not exceed screen width
          textAlign: "center",
          boxSizing: "border-box",
        });

        document.body.appendChild(notification);

        // Automatically remove the notification after 3 seconds
        setTimeout(() => {
          notification.remove();
        }, 2000);
      }

      if (event.data == null) {
        // prevent "Enter" key in android browser decimal keypad mode
        if (event.inputType == "insertLineBreak") event.preventDefault();
        // in other cases, return to escape null type error
        return;
      }

      if (isQuestionTypeSubjective.value) {
        // checks if character limit is reached in case it is set
        if (!hasCharLimit.value) return;
        if (!charactersLeft.value) {
          event.preventDefault();
          return;
        }
      }
      if (isQuestionTypeNumericalFloat.value) {
        const isAlphabet = /[a-zA-Z]/.test(event.data); // Check if the input is an alphabet

        if (isAlphabet) {
          showErrorNotification("Alphabets are not allowed!");
          event.preventDefault();
          return;
        }

        const keysAllowed: string[] = [
          "0",
          "1",
          "2",
          "3",
          "4",
          "5",
          "6",
          "7",
          "8",
          "9",
          ".",
          "-",
        ];
        const keyPressed: string = event.data;
        if (
          doNumericalCharactersExceedLimit(state.numericalAnswer) ||
          !keysAllowed.includes(keyPressed) ||
          isMinusSignMisplacedInAnswer(event) ||
          // if key is "." but number already has a decimal point, or key "." is entered before any digit, prevent
          (event.data == "." &&
            (doesNumberContainDecimal(state.numericalAnswer) ||
              numericalAnswerValue(state.numericalAnswer) == null))
        ) {
          if (
            event.data == "." &&
            doesNumberContainDecimal(state.numericalAnswer)
          ) {
            showErrorNotification("You have already entered a decimal point!");
          }
          event.preventDefault();
        }
      }
      if (isQuestionTypeNumericalInteger.value) {
        const isAlphabet = /[a-zA-Z]/.test(event.data); // Check if the input is an alphabet

        if (isAlphabet) {
          showErrorNotification("Alphabets are not allowed!");
          event.preventDefault();
          return;
        }

        const keysAllowed: string[] = [
          "0",
          "1",
          "2",
          "3",
          "4",
          "5",
          "6",
          "7",
          "8",
          "9",
          "-",
        ];
        const keyPressed: string = event.data;
        if (
          doNumericalCharactersExceedLimit(state.numericalAnswer) ||
          !keysAllowed.includes(keyPressed) ||
          isMinusSignMisplacedInAnswer(event)
        ) {
          event.preventDefault();
        }
      }
    }

    function navigateToQuestion(questionIndex: number) {
      context.emit("navigate", questionIndex);
    }

    const questionHeaderPrefix = computed(() => {
      return `Q${
        props.currentQuestionIndex + 1
      } · ${questionTypeHeaderMapping.get(props.questionType)}`;
    });

    /** "Physics" next to the question number: the section (assessment) or theme (forms) */
    const questionSectionLabel = computed(() => {
      if (isQuizAssessment.value || isFormQuiz.value) return props.questionSetTitle || "";
      return "";
    });
    const questionTypeLabel = computed(() => questionTypeHeaderMapping.get(props.questionType) || "");
    /** the single status chip on the right of the meta row */
    const questionStatus = computed(() => {
      if (props.isMarkedForReview) {
        return { label: "MARKED FOR REVIEW", class: "bg-violet-50 text-violet-700 ring-violet-200" };
      }
      if (props.isAnswerSubmitted) {
        return { label: "ANSWERED", class: "bg-emerald-50 text-emerald-700 ring-emerald-200" };
      }
      return { label: "NOT ANSWERED", class: "bg-red-50 text-red-700 ring-red-200" };
    });

    const questionHeaderSuffix = computed(() => {
      if (isQuizAssessment.value) {
        return props.questionSetTitle;
      }
      // forms display the question set (theme/section) title when one exists
      if (isFormQuiz.value && props.questionSetTitle) {
        return props.questionSetTitle;
      }
      return `Total Questions: ${props.numQuestions}`;
    });

    // styling class for the question image and loading spinner containers
    const questionImageAreaClass = computed(() => ({
      "h-56 mb-4": props.isPortrait,
      "h-28 sm:h-36 md:h-48 lg:h-56 xl:h-80 w-1/2": !props.isPortrait,
    }));

    // styling class for the image container
    const questionImageContainerClass = computed(() => [
      questionImageAreaClass.value,
      {
        hidden: state.isImageLoading,
      },
      "border rounded-md",
    ]);

    const isQuestionImagePresent = computed(
      () => props.imageData != null && props.imageData.url != null
    );
    const areOptionsVisible = computed(() =>
      state.questionTypesWithOptions.has(props.questionType)
    );
    const isSolutionTextPresent = computed(() => props.solutionText != "");
    const isQuestionTypeSubjective = computed(
      () => props.questionType == questionType.SUBJECTIVE
    );
    const isQuestionTypeMultiChoice = computed(
      () => props.questionType == questionType.MULTI_CHOICE
    );
    const isQuestionTypeSingleChoice = computed(
      () => props.questionType == questionType.SINGLE_CHOICE
    );
    const isQuestionTypeNumericalInteger = computed(
      () => props.questionType == questionType.NUMERICAL_INTEGER
    );
    const isQuestionTypeNumericalFloat = computed(
      () => props.questionType == questionType.NUMERICAL_FLOAT
    );
    const isQuestionTypeMatrixMatch = computed(
      () => props.questionType == questionType.MATRIX_MATCH
    );
    const isQuestionTypeMatrixRating = computed(
      () => props.questionType == questionType.MATRIX_RATING
    );
    const singleRowMatrixRatingKey = computed(() => props.matrixRows?.[0] || "");
    const isSingleRowMatrixRating = computed(
      () =>
        isQuestionTypeMatrixRating.value &&
        props.matrixRows?.length === 1 &&
        !String(props.matrixRows[0] || "").trim()
    );
    const matrixRatingOptions = computed(() => props.options as { text?: string }[]);
    const matrixRatingGridStyle = computed(() => ({
      gridTemplateColumns: `repeat(${matrixRatingOptions.value.length || 1}, minmax(0, 1fr))`,
    }));
    const firstMatrixRatingLabel = computed(() => matrixRatingOptions.value[0]?.text || "");
    const lastMatrixRatingLabel = computed(
      () => matrixRatingOptions.value[matrixRatingOptions.value.length - 1]?.text || ""
    );
    const isQuestionTypeMatrixNumerical = computed(
      () => props.questionType == questionType.MATRIX_NUMERICAL
    );
    const isQuestionTypeMatrixSubjective = computed(
      () => props.questionType == questionType.MATRIX_SUBJECTIVE
    );

    // styling class to decide orientation of image + options
    // depending on portrait/landscape orientation
    const orientationClass = computed(() => {
      return [
        {
          "content-center": isQuestionImagePresent.value && !props.isPortrait,
          "flex-col": isQuestionImagePresent.value && props.isPortrait,
        },
        "flex mx-6 md:mx-10 py-4",
      ];
    });

    const optionInputType = computed(() => {
      if (!areOptionsVisible.value) return null;
      if (isQuestionTypeSingleChoice.value) return "radio";
      if (isQuestionTypeMultiChoice.value) return "checkbox";
      return null;
    });

    /**
     * classes for the various containers corresponding to the possible types of answers
     * to the various types of questions (options for MCQ, textarea for subjective)
     */
    const answerContainerClass = computed(() => ({
      "w-1/2": !props.isPortrait && isQuestionImagePresent.value,
      "w-full":
        props.isPortrait ||
        (!props.isPortrait && !isQuestionImagePresent.value),
    }));

    const hasCharLimit = computed(() => props.maxCharLimit != -1);

    const maxCharLimitClass = computed(() => {
      // class for the character limit text
      if (charactersLeft.value > 0.2 * props.maxCharLimit) {
        return "text-gray-400";
      } else if (charactersLeft.value > 0.1 * props.maxCharLimit) {
        return "text-yellow-500";
      } else return "text-red-400";
    });
    const charactersLeft = computed(() => {
      // number of characters left for the subjective answer if a limit is given
      return props.maxCharLimit - currentAnswerLength.value;
    });
    const currentAnswerLength = computed(() => {
      // length of the current answer (for subjective question)
      if (state.subjectiveAnswer == null) return 0;
      return state.subjectiveAnswer.length;
    });
    const defaultSubjectiveAnswer = computed(() => {
      // the default answer to be shown for the subjective question
      if (!isQuestionTypeSubjective.value) return "";
      if (props.submittedAnswer != null && !props.isDraftAnswerCleared) {
        if (typeof props.submittedAnswer == "string") {
          return props.submittedAnswer;
        }
        if (typeof props.submittedAnswer == "number") {
          return String(props.submittedAnswer);
        }
      }
      if (typeof props.draftAnswer == "string") {
        return props.draftAnswer;
      }
      if (typeof props.draftAnswer == "number") {
        return String(props.draftAnswer);
      }
      return "";
    });
    const defaultNumericalAnswer = computed(() => {
      if (
        !isQuestionTypeNumericalInteger.value &&
        !isQuestionTypeNumericalFloat.value
      ) {
        return null;
      }
      if (
        props.submittedAnswer != null &&
        typeof props.submittedAnswer == "number" &&
        !props.isDraftAnswerCleared
      ) {
        return props.submittedAnswer;
      }
      if (typeof props.draftAnswer == "number") {
        return props.draftAnswer;
      }
      return null;
    });
    const isAnswerDisabled = computed(
      () =>
        (props.isAnswerSubmitted && !isQuizAssessment.value && props.quizType !== "form") ||
        (props.optionalLimitReached && !props.isAnswerSubmitted) ||
        props.hasQuizEnded
    );
    // input mode refers to keypad being displayed in mobile browsers
    // "numeric" rather than "decimal": the Android decimal keypad has no "-" key
    const getInputMode = computed(() => {
      if (
        isQuestionTypeNumericalInteger.value ||
        isQuestionTypeNumericalFloat.value
      ) {
        return "numeric";
      }
      return "text";
    });

    const subjectiveAnswerBoxStyling = computed(() => [
      {
        "bg-gray-100": props.isAnswerSubmitted,
      },
      "bp-420:h-16 sm:h-20 md:h-24 px-4 placeholder-gray-400 focus:border-gray-200 focus:ring-primary disabled:cursor-not-allowed",
    ]);

    const numericalAnswerBoxStyling = computed(() => [
      {
        "text-green-500 border-green-500":
          ((props.submittedAnswer == props.correctAnswer &&
            isQuestionTypeNumericalInteger.value) ||
            (typeof props.submittedAnswer == "number" &&
              typeof props.correctAnswer == "number" &&
              Math.abs(props.submittedAnswer - props.correctAnswer) < 0.05 &&
              isQuestionTypeNumericalFloat.value)) &&
          props.isAnswerSubmitted &&
          props.isGradedQuestion &&
          (!isQuizAssessment.value ||
            (isQuizAssessment.value && props.hasQuizEnded)),
        "text-red-500 border-red-400":
          ((props.submittedAnswer != props.correctAnswer &&
            isQuestionTypeNumericalInteger.value) ||
            (typeof props.submittedAnswer == "number" &&
              typeof props.correctAnswer == "number" &&
              Math.abs(props.submittedAnswer - props.correctAnswer) >= 0.05 &&
              isQuestionTypeNumericalFloat.value)) &&
          props.isAnswerSubmitted &&
          props.isGradedQuestion &&
          (!isQuizAssessment.value ||
            (isQuizAssessment.value && props.hasQuizEnded)),
        "bg-gray-100":
          (props.isAnswerSubmitted && !props.isGradedQuestion) ||
          (isQuizAssessment.value && !props.hasQuizEnded),
      },
      "h-16 bp-500:h-12 resize-none overflow-hidden px-4 placeholder-gray-400 focus:border-gray-200 focus:ring-primary disabled:cursor-not-allowed",
    ]);

    state.subjectiveAnswer = defaultSubjectiveAnswer.value;
    state.numericalAnswer = defaultNumericalAnswer.value;

    watch(
      () => props.imageData,
      (newValue) => {
        // invoked when another item pops up which has an image
        if (newValue != null) startImageLoading();
      },
      { deep: true }
    );

    watch(
      () => props.draftAnswer,
      (newValue, oldValue) => {
        // specific to subjective and numerical questions
        // when the draft answer is updated,
        // update the subjective and numerical answer too
        if (
          typeof newValue == "string" ||
          (newValue == null && typeof oldValue == "string")
        ) {
          if (isQuestionTypeSubjective.value) {
            state.subjectiveAnswer = newValue;
          }
        }
        if (
          typeof newValue == "number" ||
          (newValue == null && typeof oldValue == "number")
        ) {
          if (isQuestionTypeSubjective.value) {
            state.subjectiveAnswer =
              newValue == null ? null : String(newValue);
            return;
          }
          if (
            isQuestionTypeNumericalInteger.value ||
            isQuestionTypeNumericalFloat.value
          ) {
            if (newValue != numericalAnswerValue(state.numericalAnswer)) {
              state.numericalAnswer = newValue;
            }
          }
        }
      }
    );

    watch(
      () => state.numericalAnswer,
      (newValue) => {
        // when entire answer is deleted, or only "-" is typed, set draftAnswer as null
        context.emit("numerical-answer-entered", numericalAnswerValue(newValue));
      }
    );

    watch(
      () => state.subjectiveAnswer,
      (newValue) => {
        if (
          newValue != null &&
          hasCharLimit.value &&
          newValue.length > props.maxCharLimit
        ) {
          // prevent answers more than the character limit from being entered via copy pasting
          state.subjectiveAnswer = newValue.substring(0, props.maxCharLimit);
        }
        context.emit("subjective-answer-entered", state.subjectiveAnswer);
      }
    );

    if (isQuestionImagePresent.value) startImageLoading();

    onMounted(() => {
      queueMathJaxTypeset(mathJaxRoot.value);
    });

    onUpdated(() => {
      queueMathJaxTypeset(mathJaxRoot.value);
    });

    return {
      questionSectionLabel,
      questionTypeLabel,
      questionStatus,
      ...toRefs(state),
      mathJaxRoot,
      questionHeaderPrefix,
      displayUserId: computed(() => props.displayId || props.userId || ""),
      questionHeaderSuffix,
      stopImageLoading,
      isSolutionTextPresent,
      optionBackgroundClass,
      isOptionMarked,
      selectOption,
      selectMatrixOption,
      isMatrixRatingOptionSelected,
      getMatrixNumericalValue,
      updateMatrixNumericalValue,
      getMatrixSubjectiveValue,
      updateMatrixSubjectiveValue,
      validateMatrixNumericalInput,
      getRowLabel,
      getColumnLabel,
      convertMatrixMatchOptionToString,
      isMatrixMatchOptionMarked,
      labelClass,
      preventKeypressIfApplicable,
      navigateToQuestion,
      questionImageAreaClass,
      questionImageContainerClass,
      isQuestionImagePresent,
      areOptionsVisible,
      isQuestionTypeSubjective,
      isQuestionTypeMultiChoice,
      isQuestionTypeSingleChoice,
      isQuestionTypeMatrixMatch,
      isQuestionTypeMatrixRating,
      isSingleRowMatrixRating,
      singleRowMatrixRatingKey,
      matrixRatingGridStyle,
      firstMatrixRatingLabel,
      lastMatrixRatingLabel,
      isQuestionTypeMatrixNumerical,
      isQuestionTypeMatrixSubjective,
      orientationClass,
      optionInputType,
      answerContainerClass,
      hasCharLimit,
      charactersLeft,
      maxCharLimitClass,
      isQuizAssessment,
      isAnswerDisabled,
      getInputMode,
      sanitizeNumericalInput,
      subjectiveAnswerBoxStyling,
      numericalAnswerBoxStyling,
      isQuestionTypeNumericalFloat,
      isQuestionTypeNumericalInteger,
      isFormQuiz,
    };
  },
  emits: [
    "option-selected",
    "subjective-answer-entered",
    "numerical-answer-entered",
    "matrix-option-selected",
    "matrix-numerical-updated",
    "matrix-subjective-updated",
    "navigate",
  ],
});
</script>

<style>
/* width */
::-webkit-scrollbar {
  width: 6px;
}

/* Track */
::-webkit-scrollbar-track {
  background: #f1f1f1;
}

/* Handle */
::-webkit-scrollbar-thumb {
  background: #888;
}

/* Handle on hover */
::-webkit-scrollbar-thumb:hover {
  background: #555;
}
</style>

<style scoped>
/* The question's own scrollbar: thin and light, so beside the docked palette's (orange) bar
   it doesn't read as a second heavy bar. Overrides the global ::-webkit-scrollbar above. */
.question-scroll {
  scrollbar-width: thin;
  scrollbar-color: #d1d5db transparent;
}
.question-scroll::-webkit-scrollbar-track {
  background: transparent;
}
.question-scroll::-webkit-scrollbar-thumb {
  background: #d1d5db;
  border-radius: 9999px;
}
</style>
