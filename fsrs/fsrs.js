var __getOwnPropNames = Object.getOwnPropertyNames;
var __esm = (fn, res, err) => function __init() {
  if (err) throw err[0];
  try {
    return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
  } catch (e) {
    throw err = [e], e;
  }
};

// node_modules/ts-fsrs/dist/schema-utils-D3LyFZWY.mjs
function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}
function roundTo(num, decimals) {
  const factor = 10 ** decimals;
  return Math.round(num * factor) / factor;
}
function isObject(value) {
  return typeof value === "object" && value !== null;
}
function isNumberArray(value) {
  if (!Array.isArray(value)) return false;
  for (const item of value) if (typeof item !== "number" || !Number.isFinite(item)) return false;
  return true;
}
var init_schema_utils_D3LyFZWY = __esm({
  "node_modules/ts-fsrs/dist/schema-utils-D3LyFZWY.mjs"() {
  }
});

// node_modules/@open-spaced-repetition/srs-kit/dist/esm/schema-DqIdTp8W.js
function isObject2(value) {
  return !!value && !Array.isArray(value) && typeof value === "object";
}
function isFiniteNumber(value) {
  return Number.isFinite(value);
}
function isPromiseLike(value) {
  return "then" in value && typeof value.then === "function";
}
function validateSync(schema, input) {
  const result = schema["~standard"].validate(input);
  if (isPromiseLike(result)) {
    Promise.resolve(result).catch((error) => {
      console.error("Async Standard Schema validation rejected", error);
    });
    throw new TypeError("Async Standard Schema validation is not supported");
  }
  return result;
}
function defineSchema(validate) {
  return {
    "~standard": {
      version: 1,
      vendor: "@open-spaced-repetition/srs-kit",
      validate
    },
    parse(input) {
      const result = validate(input);
      if (result.issues) throw new SRSSchemaError(result.issues);
      return result.value;
    },
    safeParse(input) {
      const result = validate(input);
      if (result.issues) return {
        success: false,
        issues: result.issues
      };
      return {
        success: true,
        data: result.value
      };
    }
  };
}
function parse(schema, input) {
  const result = validateSync(schema, input);
  if (result.issues) throw new SRSSchemaError(result.issues);
  return result.value;
}
function isValidDate(value) {
  return value instanceof Date && value.getTime() !== 0 && Number.isFinite(value.getTime());
}
var emptyRecordPrototype, SRSSchemaError, emptyObjectSchema, numberSchema, dateSchema, desiredRetentionSchema, elapsedDaysSchema, scheduledDaysSchema, fractionalDaysConfigSchema;
var init_schema_DqIdTp8W = __esm({
  "node_modules/@open-spaced-repetition/srs-kit/dist/esm/schema-DqIdTp8W.js"() {
    emptyRecordPrototype = Object.freeze(/* @__PURE__ */ Object.create(null));
    SRSSchemaError = class SRSSchemaError2 extends Error {
      issues;
      constructor(issues) {
        super(issues.map((issue) => issue.message).join("\n"));
        this.name = "SRSSchemaError";
        this.issues = issues;
        Error?.captureStackTrace?.(this, SRSSchemaError2);
      }
    };
    emptyObjectSchema = defineSchema((value) => {
      if (!isObject2(value) || Object.keys(value).length > 0) return { issues: [{ message: "Expected empty object" }] };
      return { value: {} };
    });
    numberSchema = defineSchema((value) => isFiniteNumber(value) ? { value } : { issues: [{ message: "Expected finite number" }] });
    dateSchema = defineSchema((value) => isValidDate(value) ? { value } : { issues: [{ message: "Expected valid Date" }] });
    desiredRetentionSchema = defineSchema((value) => isFiniteNumber(value) && value > 0 && value < 1 ? { value } : { issues: [{ message: "desiredRetention must be finite and in (0, 1)" }] });
    elapsedDaysSchema = defineSchema((value) => isFiniteNumber(value) && value >= 0 ? { value } : { issues: [{ message: "elapsedDays must be finite and non-negative" }] });
    scheduledDaysSchema = defineSchema((value) => isFiniteNumber(value) && value >= 0 ? { value } : { issues: [{ message: "scheduledDays must be finite and non-negative" }] });
    fractionalDaysConfigSchema = defineSchema((value) => {
      if (!isObject2(value)) return { issues: [{ message: "Expected fractional days config" }] };
      const fractionalDays = value.fractionalDays === void 0 ? false : value.fractionalDays;
      if (typeof fractionalDays !== "boolean") return { issues: [{ message: "Expected fractionalDays to be a boolean" }] };
      return { value: { fractionalDays } };
    });
  }
});

// node_modules/@open-spaced-repetition/srs-kit/dist/esm/state-NPwq38gs.js
var Rating, ratings, grades, ratingSchema, gradeSchema, State, states, stateSchema;
var init_state_NPwq38gs = __esm({
  "node_modules/@open-spaced-repetition/srs-kit/dist/esm/state-NPwq38gs.js"() {
    init_schema_DqIdTp8W();
    Rating = Object.freeze({
      Manual: 0,
      Again: 1,
      Hard: 2,
      Good: 3,
      Easy: 4
    });
    ratings = Object.freeze([
      Rating.Manual,
      Rating.Again,
      Rating.Hard,
      Rating.Good,
      Rating.Easy
    ]);
    grades = Object.freeze([
      Rating.Again,
      Rating.Hard,
      Rating.Good,
      Rating.Easy
    ]);
    ratingSchema = defineSchema((value) => value === Rating.Manual || value === Rating.Again || value === Rating.Hard || value === Rating.Good || value === Rating.Easy ? { value } : { issues: [{ message: "Expected rating" }] });
    gradeSchema = defineSchema((value) => value === Rating.Again || value === Rating.Hard || value === Rating.Good || value === Rating.Easy ? { value } : { issues: [{ message: "Expected grade" }] });
    State = Object.freeze({
      New: 0,
      Learning: 1,
      Review: 2,
      Relearning: 3
    });
    states = Object.freeze([
      State.New,
      State.Learning,
      State.Review,
      State.Relearning
    ]);
    stateSchema = defineSchema((value) => value === State.New || value === State.Learning || value === State.Review || value === State.Relearning ? { value } : { issues: [{ message: "Expected state" }] });
  }
});

// node_modules/@open-spaced-repetition/srs-kit/dist/esm/middleware-DRu8gnqy.js
function defineMiddleware(definition) {
  return definition;
}
var statsConfigSchema, statsFieldsSchema, schedulerStatsMiddleware;
var init_middleware_DRu8gnqy = __esm({
  "node_modules/@open-spaced-repetition/srs-kit/dist/esm/middleware-DRu8gnqy.js"() {
    init_state_NPwq38gs();
    init_schema_DqIdTp8W();
    statsConfigSchema = defineSchema((value) => {
      if (!isObject2(value)) return { issues: [{ message: "Expected stats config object" }] };
      const { clearStatsOnForget } = value;
      if (clearStatsOnForget === void 0) return { value: { clearStatsOnForget: true } };
      if (typeof clearStatsOnForget !== "boolean") return { issues: [{ message: "Expected boolean clearStatsOnForget" }] };
      return { value: { clearStatsOnForget } };
    });
    statsFieldsSchema = defineSchema((value) => {
      if (!isObject2(value)) return { issues: [{ message: "Expected stats object" }] };
      const { reps, lapses } = value;
      if (typeof reps !== "number" || !Number.isSafeInteger(reps) || reps < 0) return { issues: [{ message: "Expected non-negative integer reps" }] };
      if (typeof lapses !== "number" || !Number.isSafeInteger(lapses) || lapses < 0) return { issues: [{ message: "Expected non-negative integer lapses" }] };
      return { value: {
        reps,
        lapses
      } };
    });
    schedulerStatsMiddleware = defineMiddleware({
      name: /* @__PURE__ */ Symbol("srs-kit.stats"),
      schema: {
        config: statsConfigSchema,
        card: statsFieldsSchema
      },
      defaultValue: { card(ctx) {
        if (ctx.operation === "forget" && ctx.config.clearStatsOnForget === false) {
          const card = ctx.input;
          return {
            reps: card.reps,
            lapses: card.lapses
          };
        }
        return {
          reps: 0,
          lapses: 0
        };
      } },
      handlers: {
        review(ctx, next) {
          next();
          const card = ctx.input.card;
          const previousState = card.state;
          const previousLapses = card.lapses;
          const isLapse = ctx.input.grade === Rating.Again && previousState === State.Review;
          ctx.result.card.reps = card.reps + 1;
          ctx.result.card.lapses = isLapse ? previousLapses + 1 : previousLapses;
        },
        rollback(ctx, next) {
          next();
          const card = ctx.input.card;
          const revlog = ctx.input.revlog;
          const isLapse = revlog.rating === Rating.Again && revlog.state === State.Review;
          ctx.result.card.reps = Math.max(0, card.reps - 1);
          ctx.result.card.lapses = Math.max(0, card.lapses - (isLapse ? 1 : 0));
        }
      }
    });
  }
});

// node_modules/@open-spaced-repetition/srs-kit/dist/esm/model/index.js
function defineModel(definition) {
  return definition;
}
var init_model = __esm({
  "node_modules/@open-spaced-repetition/srs-kit/dist/esm/model/index.js"() {
  }
});

// node_modules/@open-spaced-repetition/srs-kit/dist/esm/index.js
var init_esm = __esm({
  "node_modules/@open-spaced-repetition/srs-kit/dist/esm/index.js"() {
    init_schema_DqIdTp8W();
    init_middleware_DRu8gnqy();
    init_state_NPwq38gs();
    init_model();
  }
});

// node_modules/ts-fsrs/dist/schema-BcQtDzN0.mjs
var FSRSMemoryStateSchema;
var init_schema_BcQtDzN0 = __esm({
  "node_modules/ts-fsrs/dist/schema-BcQtDzN0.mjs"() {
    init_schema_utils_D3LyFZWY();
    init_esm();
    FSRSMemoryStateSchema = defineSchema((value) => {
      if (isObject(value) && isFiniteNumber(value.stability) && isFiniteNumber(value.difficulty)) return { value: {
        stability: value.stability,
        difficulty: value.difficulty
      } };
      return { issues: [{ message: "Expected FSRS memory state" }] };
    });
  }
});

// node_modules/ts-fsrs/dist/error.mjs
var FSRSError, FSRSValidationError;
var init_error = __esm({
  "node_modules/ts-fsrs/dist/error.mjs"() {
    FSRSError = class FSRSError2 extends Error {
      constructor(message = "FSRS Error") {
        super(message);
        this.name = "FSRSError";
        Error.captureStackTrace?.(this, FSRSError2);
      }
    };
    FSRSValidationError = class FSRSValidationError2 extends FSRSError {
      constructor(message) {
        super(message);
        this.name = "FSRSValidationError";
        Error.captureStackTrace?.(this, FSRSValidationError2);
      }
    };
  }
});

// node_modules/ts-fsrs/dist/constants-BFd8TK4z.mjs
var FSRS5_DECAY, FSRS5_FACTOR, FSRS5_MODEL_BOUNDS, FSRS5_DEFAULT_WEIGHTS;
var init_constants_BFd8TK4z = __esm({
  "node_modules/ts-fsrs/dist/constants-BFd8TK4z.mjs"() {
    FSRS5_DECAY = 0.5;
    FSRS5_FACTOR = 19 / 81;
    FSRS5_MODEL_BOUNDS = Object.freeze({
      sMin: 0.01,
      sMax: 36500,
      dMin: 1,
      dMax: 10
    });
    FSRS5_DEFAULT_WEIGHTS = Object.freeze([
      0.40255,
      1.18385,
      3.173,
      15.69105,
      7.1949,
      0.5345,
      1.4604,
      46e-4,
      1.54575,
      0.1192,
      1.01925,
      1.9395,
      0.11,
      0.29605,
      2.2698,
      0.2315,
      2.9898,
      0.51655,
      0.6621
    ]);
  }
});

// node_modules/ts-fsrs/dist/fsrs-6-CsW_0HyY.mjs
var FSRS6_DECAY, FSRS6_MODEL_BOUNDS, FSRS6_DEFAULT_WEIGHTS, FSRS6ParameterBounds, decaySchema, clipFSRS6Parameters, checkFSRS6Parameters, migrateFSRS6Parameters, fsrs6ConfigSchema, computeDecayFactor, FSRS6Algorithm, createFSRS6Model, FSRS6Model;
var init_fsrs_6_CsW_0HyY = __esm({
  "node_modules/ts-fsrs/dist/fsrs-6-CsW_0HyY.mjs"() {
    init_error();
    init_schema_utils_D3LyFZWY();
    init_schema_BcQtDzN0();
    init_constants_BFd8TK4z();
    init_esm();
    FSRS6_DECAY = 0.1542;
    FSRS6_MODEL_BOUNDS = Object.freeze({
      sMin: 1e-3,
      sMax: 36500,
      dMin: 1,
      dMax: 10
    });
    FSRS6_DEFAULT_WEIGHTS = Object.freeze([
      0.212,
      1.2931,
      2.3065,
      8.2956,
      6.4133,
      0.8334,
      3.0194,
      1e-3,
      1.8722,
      0.1666,
      0.796,
      1.4835,
      0.0614,
      0.2629,
      1.6483,
      0.6014,
      1.8729,
      0.5425,
      0.0912,
      0.0658,
      FSRS6_DECAY
    ]);
    FSRS6ParameterBounds = (w17W18Ceiling, enableShortTerm = true) => [
      [FSRS6_MODEL_BOUNDS.sMin, 100],
      [FSRS6_MODEL_BOUNDS.sMin, 100],
      [FSRS6_MODEL_BOUNDS.sMin, 100],
      [FSRS6_MODEL_BOUNDS.sMin, 100],
      [FSRS6_MODEL_BOUNDS.dMin, FSRS6_MODEL_BOUNDS.dMax],
      [1e-3, 4],
      [1e-3, 4],
      [1e-3, 0.75],
      [0, 4.5],
      [0, 0.8],
      [1e-3, 3.5],
      [1e-3, 5],
      [1e-3, 0.25],
      [1e-3, 0.9],
      [0, 4],
      [0, 1],
      [1, 6],
      [0, w17W18Ceiling],
      [0, w17W18Ceiling],
      [enableShortTerm ? 0.01 : 0, 0.8],
      [0.1, 0.8]
    ];
    decaySchema = defineSchema((value) => typeof value === "number" && value >= 0.1 && value <= 0.8 ? { value } : { issues: [{ message: "Expected decay between 0.1 and 0.8" }] });
    clipFSRS6Parameters = (parameters, numRelearningSteps = 0, enableShortTerm = true) => {
      const clip = FSRS6ParameterBounds(2, enableShortTerm).slice(0, parameters.length);
      if (Math.max(0, numRelearningSteps) > 1 && parameters.length >= 19) {
        const w11 = clamp(parameters[11] || 0, clip[11][0], clip[11][1]);
        const w13 = clamp(parameters[13] || 0, clip[13][0], clip[13][1]);
        const w14 = clamp(parameters[14] || 0, clip[14][0], clip[14][1]);
        const value = -(Math.log(w11) + Math.log(Math.pow(2, w13) - 1) + w14 * 0.3) / numRelearningSteps;
        const w17W18Ceiling = clamp(roundTo(Math.sqrt(Math.max(value, 0)), 8), 0.01, 2);
        clip[17] = [clip[17][0], w17W18Ceiling];
        clip[18] = [clip[18][0], w17W18Ceiling];
      }
      return clip.map(([min, max], index) => clamp(parameters[index] || 0, min, max));
    };
    checkFSRS6Parameters = (parameters, numRelearningSteps = 0, enableShortTerm = true) => {
      const clipped = clipFSRS6Parameters(Array.from(parameters), numRelearningSteps, enableShortTerm);
      if (!(parameters.length === FSRS6_DEFAULT_WEIGHTS.length && clipped.every((value, index) => value === parameters[index]))) throw new FSRSValidationError("Expected FSRS6 weights within model bounds.");
      return parameters;
    };
    migrateFSRS6Parameters = (parameters) => {
      if (!Array.isArray(parameters) || parameters.length === 0) return [...FSRS6_DEFAULT_WEIGHTS];
      switch (parameters.length) {
        case 21:
          return Array.from(parameters);
        case 19:
          return Array.from(parameters).concat([0, FSRS5_DECAY]);
        case 17: {
          const weights = Array.from(parameters);
          weights[4] = +(weights[5] * 2 + weights[4]).toFixed(8);
          weights[5] = +(Math.log(weights[5] * 3 + 1) / 3).toFixed(8);
          weights[6] = +(weights[6] + 0.5).toFixed(8);
          return weights.concat([
            0,
            0,
            0,
            FSRS5_DECAY
          ]);
        }
        default:
          throw new FSRSValidationError(`Invalid parameters length "${parameters.length}", expected 17, 19 or 21.`);
      }
    };
    fsrs6ConfigSchema = defineSchema((value) => {
      if (isObject2(value) && isNumberArray(value.weights) && typeof value.enableShortTerm === "boolean" && typeof value.numRelearningSteps === "number" && Number.isSafeInteger(value.numRelearningSteps) && value.numRelearningSteps >= 0) return { value: {
        weights: value.weights,
        enableShortTerm: value.enableShortTerm,
        numRelearningSteps: value.numRelearningSteps
      } };
      return { issues: [{ message: "Expected FSRS6 config" }] };
    });
    computeDecayFactor = (decayOrParams) => {
      const decay = typeof decayOrParams === "number" ? -decayOrParams : -decayOrParams[20];
      const factor = Math.exp(Math.pow(decay, -1) * Math.log(0.9)) - 1;
      return {
        decay,
        factor: roundTo(factor, 8)
      };
    };
    FSRS6Algorithm = class {
      weights;
      enableShortTerm;
      bounds;
      decayWeight = NaN;
      decay = 0;
      factor = 0;
      forgetting_curve;
      constructor(weights, enableShortTerm, bounds) {
        this.weights = weights;
        this.enableShortTerm = enableShortTerm;
        this.bounds = bounds;
        if (!Array.isArray(weights) || weights.length !== 21) throw new FSRSValidationError(`FSRS6Algorithm requires exactly 21 weights, but received ${weights?.length}`);
        this.forgetting_curve = (elapsed_days, stability) => {
          const { decay, factor } = this.getDecayFactor();
          return roundTo(Math.pow(1 + factor * elapsed_days / stability, decay), 8);
        };
      }
      getDecayFactor() {
        const decayWeight = this.weights[20];
        if (decayWeight !== this.decayWeight) {
          const { decay, factor } = computeDecayFactor(decayWeight);
          this.decayWeight = decayWeight;
          this.decay = decay;
          this.factor = factor;
        }
        return {
          decay: this.decay,
          factor: this.factor
        };
      }
      init_stability(g) {
        return clamp(this.weights[g - 1], this.bounds.sMin, this.bounds.sMax);
      }
      init_difficulty(g) {
        const w = this.weights;
        const d = w[4] - Math.exp((g - 1) * w[5]) + 1;
        return roundTo(d, 8);
      }
      next_interval(s, desired_retention) {
        if (!Number.isFinite(desired_retention) || desired_retention <= 0 || desired_retention > 1) throw new FSRSValidationError("Desired retention rate should be in the range (0,1]");
        const { decay, factor } = this.getDecayFactor();
        return Math.max(Math.round(s / factor * (Math.pow(desired_retention, 1 / decay) - 1)), 1);
      }
      /**
      * @see https://github.com/open-spaced-repetition/fsrs4anki/issues/697
      */
      linear_damping(delta_d, old_d) {
        return roundTo(delta_d * (10 - old_d) / 9, 8);
      }
      next_difficulty(d, g) {
        const delta_d = -this.weights[6] * (g - 3);
        const next_d = d + this.linear_damping(delta_d, d);
        return clamp(this.mean_reversion(this.init_difficulty(Rating.Easy), next_d), 1, 10);
      }
      mean_reversion(init, current) {
        const w = this.weights;
        return roundTo(w[7] * init + (1 - w[7]) * current, 8);
      }
      next_recall_stability(d, s, r, g) {
        const w = this.weights;
        const hard_penalty = Rating.Hard === g ? w[15] : 1;
        const easy_bound = Rating.Easy === g ? w[16] : 1;
        return roundTo(clamp(s * (1 + Math.exp(w[8]) * (11 - d) * Math.pow(s, -w[9]) * (Math.exp((1 - r) * w[10]) - 1) * hard_penalty * easy_bound), this.bounds.sMin, this.bounds.sMax), 8);
      }
      next_forget_stability(d, s, r) {
        const w = this.weights;
        return roundTo(clamp(w[11] * Math.pow(d, -w[12]) * (Math.pow(s + 1, w[13]) - 1) * Math.exp((1 - r) * w[14]), this.bounds.sMin, this.bounds.sMax), 8);
      }
      next_short_term_stability(s, g) {
        const w = this.weights;
        const sinc = Math.pow(s, -w[19]) * Math.exp(w[17] * (g - 3 + w[18]));
        const maskedSinc = g >= Rating.Hard ? Math.max(sinc, 1) : sinc;
        return roundTo(clamp(s * maskedSinc, this.bounds.sMin, this.bounds.sMax), 8);
      }
      next_state(memory_state, t, g, r) {
        const { difficulty: d, stability: s } = memory_state ?? {
          difficulty: 0,
          stability: 0
        };
        if (t < 0) throw new FSRSValidationError(`Invalid delta_t "${t}"`);
        if (g < 0 || g > 4) throw new FSRSValidationError(`Invalid grade "${g}"`);
        if (g === Rating.Manual) return {
          difficulty: d,
          stability: s
        };
        const grade = g;
        if (d === 0 && s === 0) return {
          difficulty: clamp(this.init_difficulty(grade), 1, 10),
          stability: this.init_stability(grade)
        };
        if (d < 1 || s < this.bounds.sMin) throw new FSRSValidationError(`Invalid memory state { difficulty: ${d}, stability: ${s} }`);
        const w = this.weights;
        r = typeof r === "number" ? r : this.forgetting_curve(t, s);
        let new_s;
        if (t === 0 && this.enableShortTerm) new_s = this.next_short_term_stability(s, grade);
        else if (g === 1) {
          const s_after_fail = this.next_forget_stability(d, s, r);
          let [w_17, w_18] = [0, 0];
          if (this.enableShortTerm) {
            w_17 = w[17];
            w_18 = w[18];
          }
          const next_s_min = s / Math.exp(w_17 * w_18);
          new_s = clamp(roundTo(next_s_min, 8), this.bounds.sMin, s_after_fail);
        } else new_s = this.next_recall_stability(d, s, r, grade);
        return {
          difficulty: this.next_difficulty(d, grade),
          stability: new_s
        };
      }
    };
    createFSRS6Model = (config) => {
      const bounds = FSRS6_MODEL_BOUNDS;
      const algo = new FSRS6Algorithm(config.weights, config.enableShortTerm, FSRS6_MODEL_BOUNDS);
      const step = ({ memoryState, rating, elapsedDays, retrievability }) => {
        return algo.next_state(memoryState, elapsedDays, rating, retrievability);
      };
      const nextInterval = (memoryState, desiredRetention) => {
        return algo.next_interval(memoryState.stability, desiredRetention);
      };
      const forgettingCurve = (memoryState, elapsedDays) => {
        return algo.forgetting_curve(elapsedDays, memoryState.stability);
      };
      const forward = ({ history, initialState }) => {
        const states2 = [];
        let memoryState = initialState || null;
        for (const review of history) {
          memoryState = step({
            memoryState,
            rating: review.rating,
            elapsedDays: review.deltaT
          });
          states2.push(memoryState);
        }
        return states2;
      };
      return {
        config,
        bounds,
        algorithm: algo,
        step,
        nextInterval,
        forgettingCurve,
        forward
      };
    };
    FSRS6Model = defineModel({
      name: "fsrs-6",
      schema: {
        config: fsrs6ConfigSchema,
        memoryState: FSRSMemoryStateSchema
      },
      defaultValue: { memoryState() {
        return {
          stability: 0,
          difficulty: 0
        };
      } },
      create({ config, migrate = true, clip = true, check = true, bypass = false }) {
        if (bypass) return createFSRS6Model(config);
        let weights = migrate ? migrateFSRS6Parameters(config.weights) : config.weights;
        if (clip && Array.isArray(weights)) weights = clipFSRS6Parameters(weights, config.numRelearningSteps, config.enableShortTerm);
        if (check) checkFSRS6Parameters(weights, config.numRelearningSteps, config.enableShortTerm);
        const $config = fsrs6ConfigSchema.parse({
          weights,
          enableShortTerm: config.enableShortTerm,
          numRelearningSteps: config.numRelearningSteps
        });
        return createFSRS6Model(Object.freeze($config));
      }
    });
  }
});

// node_modules/ts-fsrs/dist/middlewares-BTDACQpv.mjs
init_schema_utils_D3LyFZWY();
init_schema_BcQtDzN0();
init_error();
init_esm();
var FUZZ_RANGES = Object.freeze([
  {
    start: 2.5,
    end: 7,
    factor: 0.15
  },
  {
    start: 7,
    end: 20,
    factor: 0.1
  },
  {
    start: 20,
    end: Number.POSITIVE_INFINITY,
    factor: 0.05
  }
]);
function getFuzzRange(interval, elapsedDays, maximumInterval, fuzzRanges = FUZZ_RANGES) {
  let delta = 1;
  for (const range of fuzzRanges) delta += range.factor * Math.max(Math.min(interval, range.end) - range.start, 0);
  const cappedInterval = Math.min(interval, maximumInterval);
  let minInterval = Math.max(2, Math.round(cappedInterval - delta));
  const maxInterval = Math.min(Math.round(cappedInterval + delta), maximumInterval);
  if (cappedInterval > elapsedDays) minInterval = Math.max(minInterval, elapsedDays + 1);
  minInterval = Math.min(minInterval, maxInterval);
  return {
    minInterval,
    maxInterval
  };
}
function fnv1a32(str) {
  let hash = 2166136261;
  for (let index = 0; index < str.length; index += 1) {
    hash ^= str.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    let t = a += 1831565813;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
var fnv1aMulberry32Rng = (seed) => mulberry32(fnv1a32(seed));
function withFuzzing(interval, elapsedDays, config, seed) {
  if (!config.enableFuzz || interval < 2.5) return config.fractionalDays ? interval : Math.round(interval);
  const { minInterval, maxInterval } = getFuzzRange(interval, elapsedDays, config.maximumInterval);
  const fuzzFactor = fnv1aMulberry32Rng(seed ?? String(Date.now()))();
  return Math.floor(fuzzFactor * (maxInterval - minInterval + 1) + minInterval);
}
var DECIMAL_PATTERN = /^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/;
var ConvertStepUnitToMinutes = (step) => {
  if (typeof step !== "string" || step.length < 2) throw new FSRSValidationError(`Invalid step value: ${step}`);
  const unit = step.slice(-1);
  const numericPart = step.slice(0, -1);
  if (!DECIMAL_PATTERN.test(numericPart)) throw new FSRSValidationError(`Invalid step value: ${step}`);
  const value = Number(numericPart);
  if (!Number.isFinite(value)) throw new FSRSValidationError(`Invalid step value: ${step}`);
  let minutes;
  switch (unit) {
    case "m":
      minutes = value;
      break;
    case "h":
      minutes = value * 60;
      break;
    case "d":
      minutes = value * 1440;
      break;
    default:
      throw new FSRSValidationError(`Invalid step unit: ${step}, expected m/h/d`);
  }
  if (!Number.isFinite(minutes) || !Number.isFinite(minutes * 60)) throw new FSRSValidationError(`Invalid step value: ${step}`);
  return minutes;
};
var calculateLearningSteps = (config, state, learningStep) => {
  const steps = state === State.Relearning || state === State.Review ? config.relearningSteps : config.learningSteps;
  const stepsLength = steps.length;
  if (stepsLength === 0 || learningStep >= stepsLength) return {};
  const learningStepUnit = steps[Math.max(0, learningStep)];
  if (state === State.Review) return { [Rating.Again]: {
    scheduledMinutes: ConvertStepUnitToMinutes(learningStepUnit),
    nextStep: 0
  } };
  const firstMinutes = ConvertStepUnitToMinutes(steps[0]);
  const secondMinutes = stepsLength > 1 ? ConvertStepUnitToMinutes(steps[1]) : void 0;
  const hardMinutes = secondMinutes === void 0 ? firstMinutes * 1.5 : (firstMinutes + secondMinutes) / 2;
  const result = {
    [Rating.Again]: {
      scheduledMinutes: firstMinutes,
      nextStep: 0
    },
    [Rating.Hard]: {
      scheduledMinutes: hardMinutes,
      nextStep: learningStep
    }
  };
  const nextStepUnit = steps[learningStep + 1];
  if (nextStepUnit) {
    const nextMinutes = learningStep === 0 && secondMinutes !== void 0 ? secondMinutes : ConvertStepUnitToMinutes(nextStepUnit);
    if (nextMinutes > 0) result[Rating.Good] = {
      scheduledMinutes: nextMinutes,
      nextStep: learningStep + 1
    };
  }
  return result;
};
var defaultLearningSteps = Object.freeze(["1m", "10m"]);
var defaultRelearningSteps = Object.freeze(["10m"]);
function isStepUnit(value) {
  if (typeof value !== "string") return false;
  try {
    const minutes = ConvertStepUnitToMinutes(value);
    return Number.isFinite(minutes * 9e4);
  } catch {
    return false;
  }
}
function isStepList(value) {
  if (!Array.isArray(value) || Object.getOwnPropertyNames(value).length - 1 < value.length) return false;
  for (let index = 0; index < value.length; index++) if (!Object.hasOwn(value, index) || !isStepUnit(value[index])) return false;
  return true;
}
var learningStepsConfigSchema = defineSchema((value) => {
  if (!isObject2(value)) return { issues: [{ message: "Expected learning steps config object" }] };
  const { enableShortTerm, learningSteps, relearningSteps } = value;
  if (typeof enableShortTerm !== "boolean") return { issues: [{ message: "Expected enableShortTerm boolean" }] };
  if (!isStepList(learningSteps)) return { issues: [{ message: "Expected valid learningSteps array" }] };
  if (!isStepList(relearningSteps)) return { issues: [{ message: "Expected valid relearningSteps array" }] };
  const { graduatingInterval = 1, allowModelOverride = false } = value;
  if (!isFiniteNumber(graduatingInterval) || graduatingInterval <= 0) return { issues: [{ message: "Expected positive graduatingInterval days" }] };
  if (typeof allowModelOverride !== "boolean") return { issues: [{ message: "Expected allowModelOverride boolean" }] };
  return { value: {
    enableShortTerm,
    learningSteps,
    relearningSteps,
    graduatingInterval,
    allowModelOverride
  } };
});
var learningStepFieldsSchema = defineSchema((value) => {
  if (!isObject2(value)) return { issues: [{ message: "Expected learning step fields object" }] };
  const { learningStep } = value;
  if (learningStep === void 0) return { value: { learningStep: 0 } };
  if (typeof learningStep !== "number" || !Number.isSafeInteger(learningStep) || learningStep < 0) return { issues: [{ message: "Expected non-negative integer learningStep" }] };
  return { value: { learningStep } };
});
function calculateScheduleDays(candidates, maximumInterval) {
  const first = Math.min(candidates[0], maximumInterval);
  if (candidates.length === 1) return [first];
  const second = Math.min(Math.max(candidates[1], first === 0 ? 0 : first + 1), maximumInterval);
  if (candidates.length === 2) return [first, second];
  const third = Math.min(Math.max(candidates[2], second === 0 ? 0 : second + 1), maximumInterval);
  if (candidates.length === 3) return [
    first,
    second,
    third
  ];
  return [
    first,
    second,
    third,
    Math.min(Math.max(candidates[3], third === 0 ? 0 : third + 1), maximumInterval)
  ];
}
var SECONDS_PER_DAY = 86400;
var toSeconds = (days) => Math.round(days * SECONDS_PER_DAY);
function calculateScheduleDay(candidates, maximumInterval) {
  let scheduledDay;
  let subDay = candidates[0];
  for (let index = 0; index < candidates.length; index++) {
    const interval = candidates[index];
    if (interval >= 1) scheduledDay = Math.min(scheduledDay === void 0 ? interval : Math.max(interval, scheduledDay + 1), maximumInterval);
    else if (scheduledDay === void 0 && index > 0) {
      const raised = Math.max(interval, subDay);
      subDay = subDay > 0 && toSeconds(interval) >= toSeconds(candidates[index - 1]) && toSeconds(raised) === toSeconds(subDay) ? subDay + 1 / SECONDS_PER_DAY : raised;
    }
  }
  return scheduledDay ?? subDay;
}
var COST_ADR_DEFAULT_POLICY = Object.freeze({
  coefficients: Object.freeze([
    -0.202,
    9.14,
    -0.0978,
    0.226,
    -5.31,
    -7.44,
    24.1,
    -0.375,
    1.81,
    -22.9,
    -5.82,
    22.3,
    1.72,
    -1.99,
    -19.4
  ]),
  costWeightMin: 0,
  costWeightMax: 1024,
  retentionMin: 0.3,
  retentionMax: 0.995,
  bounds: Object.freeze({
    sMin: 1e-4,
    sMax: 36500,
    dMin: 1,
    dMax: 10
  })
});
function evaluateCostAdrRetention(policy, memoryState, costWeight) {
  const { bounds, coefficients } = policy;
  const stability = clamp(memoryState.stability, bounds.sMin, bounds.sMax);
  const difficulty = clamp(memoryState.difficulty, bounds.dMin, bounds.dMax);
  const logMin = Math.log(bounds.sMin);
  const xs = clamp((Math.log(stability) - logMin) / (Math.log(bounds.sMax) - logMin), 0, 1);
  const xd = clamp((difficulty - bounds.dMin) / (bounds.dMax - bounds.dMin), 0, 1);
  const weight = clamp(costWeight, policy.costWeightMin, policy.costWeightMax);
  const logWeightMin = Math.log1p(policy.costWeightMin);
  const z = clamp((Math.log1p(weight) - logWeightMin) / (Math.log1p(policy.costWeightMax) - logWeightMin), 0, 1);
  const features = [
    1,
    xs,
    xd,
    xs * xd,
    xs * xs
  ];
  const dot = (offset) => features.reduce((sum, feature, index) => sum + coefficients[offset + index] * feature, 0);
  const value = dot(0) - softplus(dot(5)) * z - softplus(dot(10)) * z * z;
  const exp = Math.exp(-Math.abs(value));
  const sigmoid = value >= 0 ? 1 / (1 + exp) : exp / (1 + exp);
  return clamp(policy.retentionMin + (policy.retentionMax - policy.retentionMin) * sigmoid, policy.retentionMin, policy.retentionMax);
}
function softplus(value) {
  if (value > 20) return value;
  if (value < -20) return Math.exp(value);
  return Math.log1p(Math.exp(value));
}
var costAdrPolicySchema = defineSchema((value) => {
  if (!isObject2(value) || !isNumberArray(value.coefficients) || value.coefficients.length !== 15 || value.coefficients.some((coefficient) => coefficient < -64 || coefficient > 64) || !isFiniteNumber(value.costWeightMin) || !isFiniteNumber(value.costWeightMax) || value.costWeightMin < 0 || value.costWeightMax <= value.costWeightMin || Math.log1p(value.costWeightMax) <= Math.log1p(value.costWeightMin) || !isFiniteNumber(value.retentionMin) || !isFiniteNumber(value.retentionMax) || value.retentionMin <= 0 || value.retentionMax <= value.retentionMin || value.retentionMax >= 1) return { issues: [{ message: "Expected valid Cost ADR policy" }] };
  const { bounds } = value;
  if (!isObject2(bounds) || !isFiniteNumber(bounds.sMin) || !isFiniteNumber(bounds.sMax) || !isFiniteNumber(bounds.dMin) || !isFiniteNumber(bounds.dMax) || bounds.sMin <= 0 || bounds.sMax <= bounds.sMin || Math.log(bounds.sMax) <= Math.log(bounds.sMin) || bounds.dMax <= bounds.dMin || !Number.isFinite(bounds.dMax - bounds.dMin)) return { issues: [{ message: "Expected valid Cost ADR bounds" }] };
  return { value: {
    coefficients: Array.from(value.coefficients),
    costWeightMin: value.costWeightMin,
    costWeightMax: value.costWeightMax,
    retentionMin: value.retentionMin,
    retentionMax: value.retentionMax,
    bounds: {
      sMin: bounds.sMin,
      sMax: bounds.sMax,
      dMin: bounds.dMin,
      dMax: bounds.dMax
    }
  } };
});
var costAdrConfigSchema = defineSchema((value) => {
  if (!isObject2(value) || !isFiniteNumber(value.goalCostWeight) || value.goalCostWeight < 0 || value.goalCostWeight > 1024) return { issues: [{ message: "Expected finite goalCostWeight in [0, 1024]" }] };
  const policy = costAdrPolicySchema["~standard"].validate(value.costAdrPolicy);
  if (policy.issues) return policy;
  return { value: {
    costAdrPolicy: policy.value,
    goalCostWeight: value.goalCostWeight
  } };
});
var costAdrRetentionsSymbol = /* @__PURE__ */ Symbol("ts-fsrs.cost-adr.retentions");
var schedulerCostAdrMiddleware = defineMiddleware({
  name: /* @__PURE__ */ Symbol("ts-fsrs.cost-adr"),
  schema: { config: costAdrConfigSchema },
  handlers: { nextInterval(ctx, next) {
    const { costAdrPolicy, goalCostWeight } = ctx.config;
    const candidate = ctx.candidate;
    candidate[costAdrRetentionsSymbol] ??= {
      retentions: candidate.desiredRetention,
      lastGrade: 0
    };
    const cached = candidate[costAdrRetentionsSymbol];
    for (const grade of grades) {
      if (grade > ctx.input.grade) break;
      if (grade <= cached.lastGrade) continue;
      cached.retentions[grade] = evaluateCostAdrRetention(costAdrPolicy, parse(FSRSMemoryStateSchema, candidate.step(grade)), goalCostWeight);
      cached.lastGrade = grade;
    }
    next();
  } }
});
var desiredRetentionConfigSchema = defineSchema((value) => {
  if (!isObject2(value)) return { issues: [{ message: "Expected desiredRetention in (0, 1)" }] };
  const retention = value.desiredRetention;
  const desiredRetention = {};
  if (typeof retention === "number") {
    const result = desiredRetentionSchema.safeParse(retention);
    if (!result.success) return { issues: [{ message: "Expected desiredRetention in (0, 1)" }] };
    for (const grade of grades) desiredRetention[grade] = result.data;
  } else {
    if (!isObject2(retention)) return { issues: [{ message: "Expected desiredRetention in (0, 1)" }] };
    for (const grade of grades) {
      const result = desiredRetentionSchema.safeParse(retention[grade]);
      if (!result.success) return { issues: [{ message: "Expected desiredRetention in (0, 1)" }] };
      desiredRetention[grade] = result.data;
    }
  }
  return { value: { desiredRetention } };
});
var retentionInjectedSymbol = /* @__PURE__ */ Symbol("ts-fsrs.desired-retention.injected");
var schedulerDesiredRetentionMiddleware = defineMiddleware({
  name: /* @__PURE__ */ Symbol("ts-fsrs.desired-retention"),
  schema: { config: desiredRetentionConfigSchema },
  handlers: { nextInterval(ctx, next) {
    const candidate = ctx.candidate;
    if (ctx.input.desiredRetention === void 0 && !candidate[retentionInjectedSymbol]) {
      for (const grade of grades) candidate.desiredRetention[grade] = ctx.config.desiredRetention[grade];
      candidate[retentionInjectedSymbol] = true;
    }
    next();
  } }
});
function createCardId() {
  const crypto = globalThis.crypto;
  if (typeof crypto?.randomUUID === "function") return crypto.randomUUID();
  const bytes = /* @__PURE__ */ new Uint8Array(16);
  if (typeof crypto?.getRandomValues === "function") crypto.getRandomValues(bytes);
  else for (let index = 0; index < bytes.length; index += 1) bytes[index] = Math.floor(Math.random() * 256);
  bytes[6] = bytes[6] & 15 | 64;
  bytes[8] = bytes[8] & 63 | 128;
  const hex = Array.from(bytes, (value) => value.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
function parseCardId(value) {
  if (typeof value === "string" && value.length > 0) return value;
  if (typeof value === "number" && Number.isFinite(value)) return value;
}
var fuzzingConfigSchema = defineSchema((value) => {
  if (!isObject2(value)) return { issues: [{ message: "Expected fuzzing config object" }] };
  const { enableFuzz, maximumInterval } = value;
  if (typeof enableFuzz !== "boolean") return { issues: [{ message: "Expected enableFuzz boolean" }] };
  if (typeof maximumInterval !== "number" || !Number.isSafeInteger(maximumInterval) || maximumInterval <= 0) return { issues: [{ message: "Expected positive integer maximumInterval" }] };
  const fractional = fractionalDaysConfigSchema["~standard"].validate(value);
  if (fractional.issues) return fractional;
  return { value: {
    enableFuzz,
    maximumInterval,
    fractionalDays: fractional.value.fractionalDays
  } };
});
var fuzzingCardInitInputSchema = defineSchema((value) => {
  if (!isObject2(value)) return { issues: [{ message: "Expected fuzzing card init input object" }] };
  if (value.cardId === void 0) return { value: {} };
  const cardId = parseCardId(value.cardId);
  return cardId === void 0 ? { issues: [{ message: "Expected new card cardId" }] } : { value: { cardId } };
});
var fuzzingCardFieldsSchema = defineSchema((value) => {
  if (!isObject2(value)) return { issues: [{ message: "Expected card cardId" }] };
  const cardId = parseCardId(value.cardId);
  if (cardId === void 0) return { issues: [{ message: "Expected card cardId" }] };
  const { reps } = value;
  if (typeof reps !== "number" || !Number.isSafeInteger(reps) || reps < 0) return { issues: [{ message: "Expected non-negative integer reps" }] };
  return { value: {
    cardId,
    reps
  } };
});
var fuzzingRevlogFieldsSchema = defineSchema((value) => {
  if (!isObject2(value)) return { issues: [{ message: "Expected revlog cardId" }] };
  const cardId = parseCardId(value.cardId);
  return cardId === void 0 ? { issues: [{ message: "Expected revlog cardId" }] } : { value: { cardId } };
});
var fuzzingDecoratorSymbol = /* @__PURE__ */ Symbol("ts-fsrs.fuzzing.decorator");
function createSchedulerFuzzingMiddleware(options = {}) {
  const { fuzzingRange = FUZZ_RANGES, rng = fnv1aMulberry32Rng } = options;
  function decorateInterval(ctx, reps) {
    if (!ctx.config.enableFuzz) return;
    const candidate = ctx.candidate;
    if (candidate[fuzzingDecoratorSymbol]) return;
    candidate[fuzzingDecoratorSymbol] = true;
    const nextInterval = candidate.nextInterval;
    const seed = `${ctx.input.card.cardId}${reps}`;
    let fuzzFactor;
    candidate.nextInterval = (memoryState, desiredRetention) => {
      const interval = nextInterval(memoryState, desiredRetention);
      if (interval < 2.5) return ctx.config.fractionalDays ? interval : Math.round(interval);
      const { minInterval, maxInterval } = getFuzzRange(interval, ctx.elapsedDays, ctx.config.maximumInterval, fuzzingRange);
      fuzzFactor ??= rng(seed)();
      return Math.floor(fuzzFactor * (maxInterval - minInterval + 1) + minInterval);
    };
  }
  return defineMiddleware({
    name: /* @__PURE__ */ Symbol("ts-fsrs.fuzzing"),
    schema: {
      config: fuzzingConfigSchema,
      cardInitInput: fuzzingCardInitInputSchema,
      card: fuzzingCardFieldsSchema,
      revlog: fuzzingRevlogFieldsSchema
    },
    defaultValue: { card(ctx) {
      if (ctx.operation === "forget") return {
        cardId: ctx.input.cardId,
        reps: ctx.config.clearStatsOnForget === false ? ctx.input.reps : 0
      };
      return {
        cardId: ctx.input.cardId ?? createCardId(),
        reps: 0
      };
    } },
    handlers: {
      nextInterval(ctx, next) {
        decorateInterval(ctx, ctx.input.card.reps + 1);
        if (ctx.config.enableFuzz) ctx.scheduledDays = void 0;
        next();
      },
      review(ctx, next) {
        const card = ctx.input.card;
        const reps = card.reps + 1;
        decorateInterval(ctx, reps);
        next();
        ctx.result.card.cardId = card.cardId;
        ctx.result.card.reps ??= reps;
        ctx.result.revlog.cardId = card.cardId;
      },
      rollback(ctx, next) {
        next();
        ctx.result.card.cardId = ctx.input.revlog.cardId;
        ctx.result.card.reps ??= Math.max(0, ctx.input.card.reps - 1);
      }
    }
  });
}
var schedulerFuzzingMiddleware = createSchedulerFuzzingMiddleware();
var MINUTES_PER_DAY = 1440;
var SECONDS_PER_MINUTE = 60;
var resolvedStepsSymbol = /* @__PURE__ */ Symbol("ts-fsrs.learning-steps.resolved");
var schedulerLearningStepsMiddleware = defineMiddleware({
  name: /* @__PURE__ */ Symbol("ts-fsrs.learning-steps"),
  schema: {
    config: learningStepsConfigSchema,
    card: learningStepFieldsSchema,
    revlog: learningStepFieldsSchema
  },
  defaultValue: { card() {
    return { learningStep: 0 };
  } },
  handlers: {
    nextInterval: scheduleLearningSteps,
    review(ctx, next) {
      const resolved = ctx.config.enableShortTerm ? resolveLearningSteps(ctx) : void 0;
      next();
      const { card, grade } = ctx.input;
      const { graduatingInterval } = ctx.config;
      const scheduledDays = ctx.scheduledDays;
      const step = resolved?.stepIntervals[grade] !== void 0 ? resolved.steps[grade] : void 0;
      ctx.result.revlog.learningStep = card.learningStep;
      ctx.result.card.learningStep = 0;
      if (grade === Rating.Again && resolved?.overridesStep[grade] === true || scheduledDays !== void 0 && scheduledDays < graduatingInterval) {
        ctx.result.card.state = nextLearningState(card.state);
        ctx.result.card.scheduleStatus = "learning";
        if (step) ctx.result.card.learningStep = Math.max(0, step.nextStep);
      }
    },
    rollback(ctx, next) {
      next();
      ctx.result.card.learningStep = ctx.input.revlog.learningStep;
    }
  }
});
function scheduleLearningSteps(ctx, next) {
  if (!ctx.config.enableShortTerm) {
    next();
    return;
  }
  const resolved = resolveLearningSteps(ctx);
  next();
  const { grade } = ctx.input;
  const stepInterval = resolved.stepIntervals[grade];
  if (stepInterval !== void 0 && !resolved.overridesStep[grade]) ctx.scheduledDays = stepInterval;
  return resolved;
}
function resolveLearningSteps(ctx) {
  const candidate = ctx.candidate;
  const cached = candidate[resolvedStepsSymbol];
  if (cached) return cached;
  const { card } = ctx.input;
  const { config } = ctx;
  const stepList = card.state === State.Relearning || card.state === State.Review ? config.relearningSteps : config.learningSteps;
  const steps = calculateLearningSteps(config, card.state, card.learningStep);
  const stepIntervals = {};
  for (const grade of grades) {
    const step = steps[grade];
    if (!step) continue;
    const minutes = Math.round(Math.max(0, step.scheduledMinutes) * SECONDS_PER_MINUTE) / SECONDS_PER_MINUTE;
    if (minutes > 0) stepIntervals[grade] = minutes / MINUTES_PER_DAY;
  }
  const resolved = {
    steps,
    hasSteps: stepList.length > 0,
    stepIntervals,
    overridesStep: {}
  };
  candidate[resolvedStepsSymbol] = resolved;
  const nextInterval = candidate.nextInterval;
  candidate.nextInterval = (memoryState, desiredRetention) => {
    const grade = candidate.findGrade(memoryState);
    if (grade === void 0) return nextInterval(memoryState, desiredRetention);
    const interval = getLearningStepInterval(resolved, grade, config, () => nextInterval(memoryState, desiredRetention));
    const stepInterval = resolved.stepIntervals[grade];
    resolved.overridesStep[grade] = stepInterval !== void 0 && interval !== stepInterval;
    return interval;
  };
  return resolved;
}
function getLearningStepInterval(resolved, grade, { allowModelOverride, graduatingInterval }, modelInterval) {
  const stepInterval = resolved.stepIntervals[grade];
  switch (grade) {
    case Rating.Again:
      if (stepInterval === void 0) return modelInterval();
      return allowModelOverride ? Math.max(stepInterval, Math.min(modelInterval(), graduatingInterval)) : stepInterval;
    default:
      if (stepInterval === void 0) return resolved.hasSteps ? Math.max(modelInterval(), graduatingInterval) : modelInterval();
      return allowModelOverride ? Math.max(stepInterval, modelInterval()) : stepInterval;
  }
}
function nextLearningState(state) {
  if (state === State.New) return State.Learning;
  if (state === State.Review) return State.Relearning;
  return state;
}
var leechConfigSchema = defineSchema((value) => {
  if (!isObject2(value)) return { issues: [{ message: "Expected leech config object" }] };
  const leechThreshold = value.leechThreshold === void 0 ? 0 : value.leechThreshold;
  if (typeof leechThreshold !== "number" || !Number.isSafeInteger(leechThreshold) || leechThreshold < 0) return { issues: [{ message: "Expected non-negative integer leechThreshold" }] };
  return { value: { leechThreshold } };
});
var leechCardFieldsSchema = defineSchema((value) => {
  if (!isObject2(value)) return { issues: [{ message: "Expected leech card fields" }] };
  const { lapses } = value;
  if (typeof lapses !== "number" || !Number.isSafeInteger(lapses) || lapses < 0) return { issues: [{ message: "Expected non-negative integer lapses" }] };
  return { value: { lapses } };
});
var schedulerLeechMiddleware = defineMiddleware({
  name: /* @__PURE__ */ Symbol("ts-fsrs.leech"),
  scheduleStatus: ["suspended"],
  schema: {
    config: leechConfigSchema,
    card: leechCardFieldsSchema
  },
  defaultValue: { card(ctx) {
    return { lapses: ctx.operation === "forget" && ctx.config.clearStatsOnForget === false ? ctx.input.lapses : 0 };
  } },
  handlers: {
    review(ctx, next) {
      next();
      const card = ctx.input.card;
      const isLapse = card.state === State.Review && ctx.input.grade === Rating.Again;
      ctx.result.card.lapses ??= isLapse ? card.lapses + 1 : card.lapses;
      const { lapses } = ctx.result.card;
      const { leechThreshold } = ctx.config;
      if (isLapse && leechThreshold > 0 && lapses % leechThreshold === 0) ctx.result.card.scheduleStatus = "suspended";
    },
    rollback(ctx, next) {
      next();
      const card = ctx.input.card;
      const revlog = ctx.input.revlog;
      const isLapse = revlog.rating === Rating.Again && revlog.state === State.Review;
      ctx.result.card.lapses ??= Math.max(0, card.lapses - (isLapse ? 1 : 0));
    }
  }
});
var DEFAULT_MAXIMUM_INTERVAL = 36500;
var monotonicIntervalConfigSchema = defineSchema((value) => {
  if (!isObject2(value)) return { issues: [{ message: "Expected monotonic interval config" }] };
  const maximumInterval = value.maximumInterval === void 0 ? DEFAULT_MAXIMUM_INTERVAL : value.maximumInterval;
  if (typeof maximumInterval !== "number" || !Number.isSafeInteger(maximumInterval) || maximumInterval <= 0) return { issues: [{ message: "Expected positive integer maximumInterval" }] };
  return { value: { maximumInterval } };
});
var schedulerMaximumIntervalMiddleware = defineMiddleware({
  name: /* @__PURE__ */ Symbol("ts-fsrs.maximum-interval"),
  schema: { config: monotonicIntervalConfigSchema },
  handlers: { nextInterval(ctx, next) {
    next();
    if (ctx.scheduledDays !== void 0) ctx.scheduledDays = Math.min(ctx.scheduledDays, ctx.config.maximumInterval);
  } }
});
var schedulerMonotonicIntervalMiddleware = defineMiddleware({
  name: /* @__PURE__ */ Symbol("ts-fsrs.monotonic-interval"),
  schema: { config: monotonicIntervalConfigSchema },
  handlers: { nextInterval(ctx, next) {
    const { grade } = ctx.input;
    const interval = (rating) => ctx.candidate.nextInterval(ctx.candidate.step(rating), parse(desiredRetentionSchema, ctx.candidate.desiredRetention[rating]));
    const schedule = (...candidates) => calculateScheduleDay(candidates, ctx.config.maximumInterval);
    next();
    const scheduledDays = ctx.scheduledDays;
    switch (grade) {
      case Rating.Again:
        ctx.scheduledDays = schedule(scheduledDays);
        break;
      case Rating.Hard:
        ctx.scheduledDays = schedule(interval(Rating.Again), scheduledDays);
        break;
      case Rating.Good:
        ctx.scheduledDays = schedule(interval(Rating.Again), interval(Rating.Hard), scheduledDays);
        break;
      case Rating.Easy:
        ctx.scheduledDays = schedule(interval(Rating.Again), interval(Rating.Hard), interval(Rating.Good), scheduledDays);
    }
  } }
});
var scheduledDaysFieldsSchema = defineSchema((value) => {
  if (!isObject2(value)) return { issues: [{ message: "Expected object with scheduledDays" }] };
  const scheduledDays = scheduledDaysSchema.safeParse(value.scheduledDays);
  if (!scheduledDays.success) return scheduledDays;
  return { value: { scheduledDays: scheduledDays.data } };
});
var schedulerScheduledDaysMiddleware = defineMiddleware({
  name: /* @__PURE__ */ Symbol("ts-fsrs.scheduled-days"),
  schema: {
    config: fractionalDaysConfigSchema,
    card: scheduledDaysFieldsSchema,
    revlog: scheduledDaysFieldsSchema
  },
  defaultValue: { card() {
    return { scheduledDays: 0 };
  } },
  handlers: {
    review(ctx, next) {
      const previousScheduledDays = ctx.input.card.scheduledDays;
      next();
      const days = Math.max(0, ctx.scheduledDays ?? 0);
      ctx.result.card.scheduledDays = ctx.config.fractionalDays ? days : Math.floor(days);
      ctx.result.revlog.scheduledDays = previousScheduledDays;
    },
    rollback(ctx, next) {
      next();
      ctx.result.card.scheduledDays = ctx.input.revlog.scheduledDays;
    }
  }
});

// node_modules/ts-fsrs/dist/index.mjs
init_error();
init_fsrs_6_CsW_0HyY();
init_esm();
var TypeConvert = class TypeConvert2 {
  /** @deprecated Map legacy card fields to the selected scheduler's card input and deserialize dates explicitly. */
  static card(card) {
    return {
      ...card,
      state: TypeConvert2.state(card.state),
      due: TypeConvert2.time(card.due),
      last_review: card.last_review ? TypeConvert2.time(card.last_review) : void 0
    };
  }
  /** @deprecated Use ratingSchema for numeric values; map string labels explicitly before validation. */
  static rating(value) {
    if (typeof value === "string") {
      const firstLetter = value.charAt(0).toUpperCase();
      const restOfString = value.slice(1).toLowerCase();
      const ret = Rating[`${firstLetter}${restOfString}`];
      if (ret === void 0) throw new FSRSValidationError(`Invalid rating:[${value}]`);
      return ret;
    } else if (typeof value === "number") return value;
    throw new FSRSValidationError(`Invalid rating:[${value}]`);
  }
  /** @deprecated Use stateSchema for numeric values; map string labels explicitly before validation. */
  static state(value) {
    if (typeof value === "string") {
      const firstLetter = value.charAt(0).toUpperCase();
      const restOfString = value.slice(1).toLowerCase();
      const ret = State[`${firstLetter}${restOfString}`];
      if (ret === void 0) throw new FSRSValidationError(`Invalid state:[${value}]`);
      return ret;
    } else if (typeof value === "number") return value;
    throw new FSRSValidationError(`Invalid state:[${value}]`);
  }
  /** @deprecated Use new Date(value) for supported serialized inputs and reject invalid dates before passing them to dateChrono. */
  static time(value) {
    if (value instanceof Date) return value;
    const date = new Date(value);
    if (typeof value === "object" && value !== null && !Number.isNaN(Date.parse(value) || +date)) return date;
    else if (typeof value === "string") {
      const timestamp = Date.parse(value);
      if (!Number.isNaN(timestamp)) return new Date(timestamp);
      else throw new FSRSValidationError(`Invalid date:[${value}]`);
    } else if (typeof value === "number") return new Date(value);
    throw new FSRSValidationError(`Invalid date:[${value}]`);
  }
  /** @deprecated Map review logs to the selected scheduler's revlog input; preserve pre-review timestamps for rollback. */
  static review_log(log) {
    return {
      ...log,
      due: TypeConvert2.time(log.due),
      rating: TypeConvert2.rating(log.rating),
      state: TypeConvert2.state(log.state),
      review: TypeConvert2.time(log.review)
    };
  }
};
function date_scheduler(now, t, isDay) {
  return new Date(isDay ? TypeConvert.time(now).getTime() + t * 24 * 60 * 60 * 1e3 : TypeConvert.time(now).getTime() + t * 60 * 1e3);
}
function date_diff(now, pre, unit) {
  if (!now || !pre) throw new FSRSValidationError("Invalid date");
  const diff = TypeConvert.time(now).getTime() - TypeConvert.time(pre).getTime();
  let r = 0;
  switch (unit) {
    case "days":
      r = Math.floor(diff / 864e5);
      break;
    case "minutes":
      r = Math.floor(diff / 6e4);
  }
  return r;
}
var Grades = Object.freeze([
  Rating.Again,
  Rating.Hard,
  Rating.Good,
  Rating.Easy
]);
function dateDiffInDays(last, cur) {
  const utc1 = Date.UTC(last.getUTCFullYear(), last.getUTCMonth(), last.getUTCDate());
  const utc2 = Date.UTC(cur.getUTCFullYear(), cur.getUTCMonth(), cur.getUTCDate());
  return Math.floor((utc2 - utc1) / 864e5);
}
var AbstractScheduler = class {
  last;
  current;
  review_time;
  next = /* @__PURE__ */ new Map();
  model;
  parameters;
  strategies;
  elapsed_days = 0;
  _seed;
  /** @deprecated Use defineScheduler(...).create({ config }). */
  constructor(card, now, model, parameters, strategies) {
    this.model = model;
    this.parameters = parameters;
    this.last = TypeConvert.card(card);
    this.current = TypeConvert.card(card);
    this.review_time = TypeConvert.time(now);
    this.strategies = strategies;
    this.init();
  }
  checkGrade(grade) {
    if (!Number.isFinite(grade) || grade < 1 || grade > 4) throw new FSRSValidationError(`Invalid grade "${grade}",expected 1-4`);
  }
  init() {
    const { state, last_review } = this.current;
    let interval = 0;
    if (state !== State.New && last_review) interval = dateDiffInDays(last_review, this.review_time);
    this.current.last_review = this.review_time;
    this.elapsed_days = interval;
    this.current.reps += 1;
    this._seed = `${this.review_time.getTime()}_${this.current.reps}_${this.current.difficulty * this.current.stability}`;
  }
  /** @deprecated Use scheduler.preview({ card, now }) from the new scheduler API. */
  preview() {
    return {
      [Rating.Again]: this.review(Rating.Again),
      [Rating.Hard]: this.review(Rating.Hard),
      [Rating.Good]: this.review(Rating.Good),
      [Rating.Easy]: this.review(Rating.Easy),
      [Symbol.iterator]: this.previewIterator.bind(this)
    };
  }
  *previewIterator() {
    for (const grade of Grades) yield this.review(grade);
  }
  /** @deprecated Use scheduler.review({ card, now, grade }) from the new scheduler API. */
  review(grade) {
    const { state } = this.last;
    let item;
    this.checkGrade(grade);
    switch (state) {
      case State.New:
        item = this.newState(grade);
        break;
      case State.Learning:
      case State.Relearning:
        item = this.learningState(grade);
        break;
      case State.Review:
        item = this.reviewState(grade);
    }
    return item;
  }
  buildLog(rating) {
    const { last_review, due } = this.last;
    return {
      rating,
      state: this.current.state,
      due: last_review || due,
      stability: this.current.stability,
      difficulty: this.current.difficulty,
      scheduled_days: this.current.scheduled_days,
      learning_steps: this.current.learning_steps,
      review: this.review_time
    };
  }
};
var version = "6.0.1";
var FSRSVersion = `v${version}`;
var S_MIN = FSRS6_MODEL_BOUNDS.sMin;
var S_MAX = FSRS6_MODEL_BOUNDS.sMax;
var generatorParameters = (props) => {
  const learning_steps = Array.isArray(props?.learning_steps) ? props.learning_steps : defaultLearningSteps;
  const relearning_steps = Array.isArray(props?.relearning_steps) ? props.relearning_steps : defaultRelearningSteps;
  const enable_short_term = props?.enable_short_term ?? true;
  const w = migrateFSRS6Parameters(props?.w ? Array.from(props.w) : void 0);
  return {
    request_retention: props?.request_retention || 0.9,
    maximum_interval: props?.maximum_interval || 36500,
    w,
    enable_fuzz: props?.enable_fuzz ?? false,
    enable_short_term,
    learning_steps,
    relearning_steps
  };
};
function createEmptyCard(now) {
  return {
    due: now ? TypeConvert.time(now) : /* @__PURE__ */ new Date(),
    stability: 0,
    difficulty: 0,
    scheduled_days: 0,
    reps: 0,
    lapses: 0,
    learning_steps: 0,
    state: State.New,
    last_review: void 0
  };
}
var SECONDS_PER_MINUTE2 = 60;
var BasicScheduler = class extends AbstractScheduler {
  learningSteps;
  learningStepsConfig;
  learningStepsResult;
  constructor(card, now, model, parameters, strategies) {
    super(card, now, model, parameters, strategies);
    this.learningStepsConfig = {
      learningSteps: parameters.learning_steps,
      relearningSteps: parameters.relearning_steps
    };
    let learningSteps = calculateLearningSteps;
    if (this.strategies) {
      const customStrategy = this.strategies.get("LearningSteps");
      if (customStrategy) learningSteps = customStrategy;
    }
    this.learningSteps = learningSteps;
  }
  getLearningInfo(card, grade) {
    card.learning_steps = card.learning_steps || 0;
    let steps = this.learningStepsResult;
    if (!steps) {
      steps = this.learningSteps(this.learningStepsConfig, card.state, card.learning_steps);
      this.learningStepsResult = steps;
    }
    return {
      scheduled_minutes: Math.round(Math.max(0, steps[grade]?.scheduledMinutes ?? 0) * SECONDS_PER_MINUTE2) / SECONDS_PER_MINUTE2,
      next_steps: Math.max(0, steps[grade]?.nextStep ?? 0)
    };
  }
  /**
  * @description This function applies the learning steps based on the current card's state and grade.
  */
  applyLearningSteps(nextCard, grade, to_state) {
    const { scheduled_minutes, next_steps } = this.getLearningInfo(this.current, grade);
    if (scheduled_minutes > 0 && scheduled_minutes < 1440) {
      nextCard.learning_steps = next_steps;
      nextCard.scheduled_days = 0;
      nextCard.state = to_state;
      nextCard.due = date_scheduler(this.review_time, scheduled_minutes, false);
    } else {
      nextCard.state = State.Review;
      if (scheduled_minutes >= 1440) {
        nextCard.learning_steps = next_steps;
        nextCard.due = date_scheduler(this.review_time, scheduled_minutes, false);
        nextCard.scheduled_days = Math.floor(scheduled_minutes / 1440);
      } else {
        nextCard.learning_steps = 0;
        const interval = this.scheduler_next_interval(nextCard, this.elapsed_days);
        nextCard.scheduled_days = interval;
        nextCard.due = date_scheduler(this.review_time, interval, true);
      }
    }
  }
  newState(grade) {
    const exist = this.next.get(grade);
    if (exist) return exist;
    const next = this.next_ds(this.elapsed_days, grade);
    this.applyLearningSteps(next, grade, State.Learning);
    const item = {
      card: next,
      log: this.buildLog(grade)
    };
    this.next.set(grade, item);
    return item;
  }
  learningState(grade) {
    const exist = this.next.get(grade);
    if (exist) return exist;
    const next = this.next_ds(this.elapsed_days, grade);
    this.applyLearningSteps(next, grade, this.last.state);
    const item = {
      card: next,
      log: this.buildLog(grade)
    };
    this.next.set(grade, item);
    return item;
  }
  reviewState(grade) {
    const exist = this.next.get(grade);
    if (exist) return exist;
    const interval = this.elapsed_days;
    const retrievability = this.model.forgettingCurve(this.current, interval);
    const next_again = this.next_ds(interval, Rating.Again, retrievability);
    const next_hard = this.next_ds(interval, Rating.Hard, retrievability);
    const next_good = this.next_ds(interval, Rating.Good, retrievability);
    const next_easy = this.next_ds(interval, Rating.Easy, retrievability);
    this.next_interval(next_hard, next_good, next_easy, interval);
    this.next_state(next_hard, next_good, next_easy);
    this.applyLearningSteps(next_again, Rating.Again, State.Relearning);
    next_again.lapses += 1;
    const item_again = {
      card: next_again,
      log: this.buildLog(Rating.Again)
    };
    const item_hard = {
      card: next_hard,
      log: super.buildLog(Rating.Hard)
    };
    const item_good = {
      card: next_good,
      log: super.buildLog(Rating.Good)
    };
    const item_easy = {
      card: next_easy,
      log: super.buildLog(Rating.Easy)
    };
    this.next.set(Rating.Again, item_again);
    this.next.set(Rating.Hard, item_hard);
    this.next.set(Rating.Good, item_good);
    this.next.set(Rating.Easy, item_easy);
    return this.next.get(grade);
  }
  /**
  * Review next_ds
  */
  next_ds(t, g, retrievability) {
    const next_state = this.model.step({
      memoryState: this.current,
      elapsedDays: t,
      rating: g,
      retrievability
    });
    const card = TypeConvert.card(this.current);
    card.difficulty = next_state.difficulty;
    card.stability = next_state.stability;
    return card;
  }
  /**
  * Review next_interval
  */
  next_interval(next_hard, next_good, next_easy, interval) {
    const { maximum_interval } = this.parameters;
    const [hard_interval, good_interval, easy_interval] = calculateScheduleDays([
      this.scheduler_next_interval(next_hard, interval),
      this.scheduler_next_interval(next_good, interval),
      this.scheduler_next_interval(next_easy, interval)
    ], maximum_interval);
    next_hard.scheduled_days = hard_interval;
    next_hard.due = date_scheduler(this.review_time, hard_interval, true);
    next_good.scheduled_days = good_interval;
    next_good.due = date_scheduler(this.review_time, good_interval, true);
    next_easy.scheduled_days = easy_interval;
    next_easy.due = date_scheduler(this.review_time, easy_interval, true);
  }
  scheduler_next_interval(card, elapsed_days) {
    const params = this.parameters;
    const base = this.model.nextInterval(card, params.request_retention);
    return withFuzzing(base, elapsed_days, {
      enableFuzz: params.enable_fuzz,
      maximumInterval: params.maximum_interval
    }, this._seed);
  }
  /**
  * Review next_state
  */
  next_state(next_hard, next_good, next_easy) {
    next_hard.state = State.Review;
    next_hard.learning_steps = 0;
    next_good.state = State.Review;
    next_good.learning_steps = 0;
    next_easy.state = State.Review;
    next_easy.learning_steps = 0;
  }
};
var LongTermScheduler = class extends AbstractScheduler {
  newState(grade) {
    const exist = this.next.get(grade);
    if (exist) return exist;
    this.current.scheduled_days = 0;
    const first_interval = 0;
    const next_again = this.next_ds(first_interval, Rating.Again);
    const next_hard = this.next_ds(first_interval, Rating.Hard);
    const next_good = this.next_ds(first_interval, Rating.Good);
    const next_easy = this.next_ds(first_interval, Rating.Easy);
    this.next_interval(next_again, next_hard, next_good, next_easy, first_interval);
    this.next_state(next_again, next_hard, next_good, next_easy);
    this.update_next(next_again, next_hard, next_good, next_easy);
    return this.next.get(grade);
  }
  next_ds(t, g) {
    const next_state = this.model.step({
      memoryState: {
        difficulty: this.current.difficulty,
        stability: this.current.stability
      },
      elapsedDays: t,
      rating: g
    });
    const card = TypeConvert.card(this.current);
    card.difficulty = next_state.difficulty;
    card.stability = next_state.stability;
    return card;
  }
  /**
  * @see https://github.com/open-spaced-repetition/ts-fsrs/issues/98#issuecomment-2241923194
  */
  learningState(grade) {
    return this.reviewState(grade);
  }
  reviewState(grade) {
    const exist = this.next.get(grade);
    if (exist) return exist;
    const interval = this.elapsed_days;
    const next_again = this.next_ds(interval, Rating.Again);
    const next_hard = this.next_ds(interval, Rating.Hard);
    const next_good = this.next_ds(interval, Rating.Good);
    const next_easy = this.next_ds(interval, Rating.Easy);
    this.next_interval(next_again, next_hard, next_good, next_easy, interval);
    this.next_state(next_again, next_hard, next_good, next_easy);
    next_again.lapses += 1;
    this.update_next(next_again, next_hard, next_good, next_easy);
    return this.next.get(grade);
  }
  /**
  * Review/New next_interval
  */
  next_interval(next_again, next_hard, next_good, next_easy, interval) {
    const { maximum_interval } = this.parameters;
    const [again_interval, hard_interval, good_interval, easy_interval] = calculateScheduleDays([
      this.scheduler_next_interval(next_again, interval),
      this.scheduler_next_interval(next_hard, interval),
      this.scheduler_next_interval(next_good, interval),
      this.scheduler_next_interval(next_easy, interval)
    ], maximum_interval);
    next_again.scheduled_days = again_interval;
    next_again.due = date_scheduler(this.review_time, again_interval, true);
    next_hard.scheduled_days = hard_interval;
    next_hard.due = date_scheduler(this.review_time, hard_interval, true);
    next_good.scheduled_days = good_interval;
    next_good.due = date_scheduler(this.review_time, good_interval, true);
    next_easy.scheduled_days = easy_interval;
    next_easy.due = date_scheduler(this.review_time, easy_interval, true);
  }
  scheduler_next_interval(card, elapsed_days) {
    const params = this.parameters;
    const base = this.model.nextInterval({
      stability: card.stability,
      difficulty: card.difficulty
    }, params.request_retention);
    return withFuzzing(base, elapsed_days, {
      enableFuzz: params.enable_fuzz,
      maximumInterval: params.maximum_interval
    }, this._seed);
  }
  /**
  * Review/New next_state
  */
  next_state(next_again, next_hard, next_good, next_easy) {
    next_again.state = State.Review;
    next_again.learning_steps = 0;
    next_hard.state = State.Review;
    next_hard.learning_steps = 0;
    next_good.state = State.Review;
    next_good.learning_steps = 0;
    next_easy.state = State.Review;
    next_easy.learning_steps = 0;
  }
  update_next(next_again, next_hard, next_good, next_easy) {
    const item_again = {
      card: next_again,
      log: this.buildLog(Rating.Again)
    };
    const item_hard = {
      card: next_hard,
      log: super.buildLog(Rating.Hard)
    };
    const item_good = {
      card: next_good,
      log: super.buildLog(Rating.Good)
    };
    const item_easy = {
      card: next_easy,
      log: super.buildLog(Rating.Easy)
    };
    this.next.set(Rating.Again, item_again);
    this.next.set(Rating.Hard, item_hard);
    this.next.set(Rating.Good, item_good);
    this.next.set(Rating.Easy, item_easy);
  }
};
var Reschedule = class {
  fsrs;
  /**
  * Creates an instance of the `Reschedule` class.
  * @param fsrs - An instance of the FSRS class used for scheduling.
  */
  constructor(fsrs2) {
    this.fsrs = fsrs2;
  }
  /**
  * Replays a review for a card and determines the next review date based on the given rating.
  * @param card - The card being reviewed.
  * @param reviewed - The date the card was reviewed.
  * @param rating - The grade given to the card during the review.
  * @returns A `RecordLogItem` containing the updated card and review log.
  */
  replay(card, reviewed, rating) {
    return this.fsrs.next(card, reviewed, rating);
  }
  /**
  * Processes a manual review for a card, allowing for custom state, stability, difficulty, and due date.
  * @param card - The card being reviewed.
  * @param state - The state of the card after the review.
  * @param reviewed - The date the card was reviewed.
  * @param stability - (Optional) The stability of the card.
  * @param difficulty - (Optional) The difficulty of the card.
  * @param due - (Optional) The due date for the next review.
  * @returns A `RecordLogItem` containing the updated card and review log.
  * @throws Will throw an error if the state or due date is not provided when required.
  */
  handleManualRating(card, state, reviewed, stability, difficulty, due) {
    if (typeof state === "undefined") throw new FSRSValidationError("reschedule: state is required for manual rating");
    let log;
    let next_card;
    if (state === State.New) {
      log = {
        rating: Rating.Manual,
        state,
        due: due ?? reviewed,
        stability: card.stability,
        difficulty: card.difficulty,
        scheduled_days: card.scheduled_days,
        learning_steps: card.learning_steps,
        review: reviewed
      };
      next_card = createEmptyCard(reviewed);
      next_card.last_review = reviewed;
    } else {
      if (typeof due === "undefined") throw new FSRSValidationError("reschedule: due is required for manual rating");
      const scheduled_days = date_diff(due, reviewed, "days");
      log = {
        rating: Rating.Manual,
        state: card.state,
        due: card.last_review || card.due,
        stability: card.stability,
        difficulty: card.difficulty,
        scheduled_days: card.scheduled_days,
        learning_steps: card.learning_steps,
        review: reviewed
      };
      next_card = {
        ...card,
        state,
        due,
        last_review: reviewed,
        stability: stability || card.stability,
        difficulty: difficulty || card.difficulty,
        scheduled_days,
        reps: card.reps + 1
      };
    }
    return {
      card: next_card,
      log
    };
  }
  /**
  * Reschedules a card based on its review history.
  *
  * @param current_card - The card to be rescheduled.
  * @param reviews - An array of review history objects.
  * @returns An array of record log items representing the rescheduling process.
  */
  reschedule(current_card, reviews) {
    const collections = [];
    let cur_card = createEmptyCard(current_card.due);
    for (const review of reviews) {
      let item;
      review.review = TypeConvert.time(review.review);
      if (review.rating === Rating.Manual) item = this.handleManualRating(cur_card, review.state, review.review, review.stability, review.difficulty, review.due ? TypeConvert.time(review.due) : void 0);
      else item = this.replay(cur_card, review.review, review.rating);
      collections.push(item);
      cur_card = item.card;
    }
    return collections;
  }
  calculateManualRecord(current_card, now, record_log_item, update_memory) {
    if (!record_log_item) return null;
    const { card: reschedule_card } = record_log_item;
    const cur_card = TypeConvert.card(current_card);
    if (cur_card.due.getTime() === reschedule_card.due.getTime()) return null;
    cur_card.scheduled_days = date_diff(reschedule_card.due, cur_card.due, "days");
    return this.handleManualRating(cur_card, reschedule_card.state, TypeConvert.time(now), update_memory ? reschedule_card.stability : void 0, update_memory ? reschedule_card.difficulty : void 0, reschedule_card.due);
  }
};
var FSRS = class {
  strategyHandler = /* @__PURE__ */ new Map();
  Scheduler;
  #parameters;
  #model;
  /** @deprecated Use DefaultScheduler(options) or defineScheduler(...).create({ config }). */
  constructor(parameters = {}) {
    this.parameters = parameters;
  }
  /** @deprecated Use the model property of a scheduler created with DefaultScheduler or defineScheduler. */
  get model() {
    return this.#model;
  }
  /** @deprecated Use scheduler.config on a scheduler created with DefaultScheduler or defineScheduler. */
  get parameters() {
    return this.#parameters;
  }
  /** @deprecated Create a new scheduler with the updated config; scheduler.config is readonly. */
  set parameters(parameters) {
    const normalized = this.prepare_parameters(parameters);
    this.#parameters = new Proxy(normalized, this.params_handler_proxy());
    this.rebuildModel();
    this.Scheduler = normalized.enable_short_term ? BasicScheduler : LongTermScheduler;
  }
  prepare_parameters = (parameters) => {
    const generated = generatorParameters(parameters);
    generated.w = clipFSRS6Parameters(Array.from(generated.w), generated.relearning_steps.length, generated.enable_short_term);
    return generated;
  };
  rebuildModel() {
    this.#model = FSRS6Model.create({
      config: {
        weights: this.#parameters.w,
        enableShortTerm: this.#parameters.enable_short_term,
        numRelearningSteps: this.#parameters.relearning_steps.length
      },
      bypass: true
    });
  }
  params_handler_proxy() {
    const _this = this;
    return { set: (target, prop, value) => {
      if (prop === "enable_short_term") _this.Scheduler = value === true ? BasicScheduler : LongTermScheduler;
      else if (prop === "w") value = clipFSRS6Parameters(migrateFSRS6Parameters(value), target.relearning_steps.length, target.enable_short_term);
      Reflect.set(target, prop, value);
      if (prop === "enable_short_term" || prop === "w") _this.rebuildModel();
      return true;
    } };
  }
  /** @deprecated Compose policies with defineScheduler(...).use(defineMiddleware(...)). */
  useStrategy(mode, handler) {
    this.strategyHandler.set(mode, handler);
    return this;
  }
  /** @deprecated Create a new scheduler definition with only the required middleware. */
  clearStrategy(mode) {
    if (mode) this.strategyHandler.delete(mode);
    else this.strategyHandler.clear();
    return this;
  }
  getScheduler(card, now) {
    return new (this.strategyHandler.get("Scheduler") || this.Scheduler)(card, now, this.#model, this.#parameters, this.strategyHandler);
  }
  /**
  * Display the collection of cards and logs for the four scenarios after scheduling the card at the current time.
  * @param card Card to be processed
  * @param now Current time or scheduled time
  * @example
  * ```typescript
  * const card: Card = createEmptyCard(new Date());
  * const f = fsrs();
  * const recordLog = f.repeat(card, new Date());
  * ```
  * @deprecated Use scheduler.preview({ card, now }) with the new card shape.
  */
  repeat(card, now) {
    return this.getScheduler(card, now).preview();
  }
  /**
  * Display the collection of cards and logs for the card scheduled at the current time, after applying a specific grade rating.
  * @param card Card to be processed
  * @param now Current time or scheduled time
  * @param grade Rating of the review (Again, Hard, Good, Easy)
  * @example
  * ```typescript
  * const card: Card = createEmptyCard(new Date());
  * const f = fsrs();
  * const recordLogItem = f.next(card, new Date(), Rating.Again);
  * ```
  * @deprecated Use scheduler.review({ card, now, grade }) with the new card shape.
  */
  next(card, now, grade) {
    const instance = this.getScheduler(card, now);
    const g = TypeConvert.rating(grade);
    if (g === Rating.Manual) throw new FSRSValidationError("Cannot review a manual rating");
    return instance.review(g);
  }
  /**
  * Get the retrievability of the card
  * @param card  Card to be processed
  * @param now  Current time or scheduled time
  * @returns  The retrievability of the card
  * @deprecated Use scheduler.model.forgettingCurve(memoryState, elapsedDays). Return 0 for New cards and clamp elapsedDays to at least zero; preserve floored elapsed 24-hour days for legacy parity rather than assuming calendar-day chronology is equivalent.
  */
  retrievability(card, now) {
    const processedCard = TypeConvert.card(card);
    now = now ? TypeConvert.time(now) : /* @__PURE__ */ new Date();
    const t = processedCard.state !== State.New ? Math.max(date_diff(now, processedCard.last_review, "days"), 0) : 0;
    return processedCard.state !== State.New ? this.#model.forgettingCurve(processedCard, t) : 0;
  }
  /**
  *
  * @param card Card to be processed
  * @param log last review log
  * @example
  * ```typescript
  * const now = new Date();
  * const f = fsrs();
  * const emptyCard = createEmptyCard(now);
  * const repeat = f.repeat(emptyCard, now);
  * const { card, log } = repeat[Rating.Hard];
  * const rollbackCard = f.rollback(card, log);
  * ```
  * @deprecated Use scheduler.rollback({ card, revlog }) with matching new-format records.
  */
  rollback(card, log) {
    const processedCard = TypeConvert.card(card);
    const processedLog = TypeConvert.review_log(log);
    if (processedLog.rating === Rating.Manual) throw new FSRSValidationError("Cannot rollback a manual rating");
    let last_due;
    let last_review;
    let last_lapses;
    switch (processedLog.state) {
      case State.New:
        last_due = processedLog.due;
        last_review = void 0;
        last_lapses = 0;
        break;
      case State.Learning:
      case State.Relearning:
      case State.Review:
        last_due = processedLog.review;
        last_review = processedLog.due;
        last_lapses = processedCard.lapses - (processedLog.rating === Rating.Again && processedLog.state === State.Review ? 1 : 0);
    }
    return {
      ...processedCard,
      due: last_due,
      stability: processedLog.stability,
      difficulty: processedLog.difficulty,
      scheduled_days: processedLog.scheduled_days,
      reps: Math.max(0, processedCard.reps - 1),
      lapses: Math.max(0, last_lapses),
      learning_steps: processedLog.learning_steps,
      state: processedLog.state,
      last_review
    };
  }
  /**
  *
  * @param card Card to be processed
  * @param now Current time or scheduled time
  * @param reset_count Should the review count information(reps,lapses) be reset. (Optional)
  * @example
  * ```typescript
  * const now = new Date();
  * const f = fsrs();
  * const emptyCard = createEmptyCard(now);
  * const scheduling_cards = f.repeat(emptyCard, now);
  * const { card, log } = scheduling_cards[Rating.Hard];
  * const forgetCard = f.forget(card, new Date(), true);
  * ```
  * @deprecated Use scheduler.forget({ card, now }); configure clearStatsOnForget explicitly to preserve the desired counter behavior.
  */
  forget(card, now, reset_count = false) {
    const processedCard = TypeConvert.card(card);
    now = TypeConvert.time(now);
    const scheduled_days = processedCard.state === State.New ? 0 : date_diff(now, processedCard.due, "days");
    const forget_log = {
      rating: Rating.Manual,
      state: processedCard.state,
      due: processedCard.due,
      stability: processedCard.stability,
      difficulty: processedCard.difficulty,
      scheduled_days,
      learning_steps: processedCard.learning_steps,
      review: now
    };
    return {
      card: {
        ...processedCard,
        due: now,
        stability: 0,
        difficulty: 0,
        scheduled_days: 0,
        reps: reset_count ? 0 : processedCard.reps,
        lapses: reset_count ? 0 : processedCard.lapses,
        learning_steps: 0,
        state: State.New,
        last_review: processedCard.last_review
      },
      log: forget_log
    };
  }
  /**
  * Reschedules the current card and returns the rescheduled collections and reschedule item.
  *
  * @param {CardInput | Card} current_card - The current card to be rescheduled.
  * @param {Array<FSRSHistory>} reviews - The array of FSRSHistory objects representing the reviews.
  * @param {Partial<RescheduleOptions>} options - The optional reschedule options.
  * @returns {IReschedule} - The rescheduled collections and reschedule item.
  *
  * @example
  * ```typescript
  * const f = fsrs()
  * const grades: Grade[] = [Rating.Good, Rating.Good, Rating.Good, Rating.Good]
  * const reviews_at = [
  *   new Date(2024, 8, 13),
  *   new Date(2024, 8, 13),
  *   new Date(2024, 8, 17),
  *   new Date(2024, 8, 28),
  * ]
  *
  * const reviews: FSRSHistory[] = []
  * for (let i = 0; i < grades.length; i++) {
  *   reviews.push({
  *     rating: grades[i],
  *     review: reviews_at[i],
  *   })
  * }
  *
  * const results_short = scheduler.reschedule(
  *   createEmptyCard(),
  *   reviews,
  *   {
  *     skipManual: false,
  *   }
  * )
  * console.log(results_short)
  * ```
  * @deprecated Use Reschedule from ts-fsrs/reschedule; convert history to rating/reviewTime records.
  */
  reschedule(current_card, reviews = [], options = {}) {
    const { reviewsOrderBy, skipManual = true, now = /* @__PURE__ */ new Date(), update_memory_state: updateMemoryState = false } = options;
    if (reviewsOrderBy && typeof reviewsOrderBy === "function") reviews.sort(reviewsOrderBy);
    if (skipManual) reviews = reviews.filter((review) => review.rating !== Rating.Manual);
    const rescheduleSvc = new Reschedule(this);
    const collections = rescheduleSvc.reschedule(options.first_card || createEmptyCard(), reviews);
    const len = collections.length;
    const cur_card = TypeConvert.card(current_card);
    return {
      collections,
      reschedule_item: rescheduleSvc.calculateManualRecord(cur_card, now, len ? collections[len - 1] : void 0, updateMemoryState) ?? null
    };
  }
};
var fsrs = (params) => {
  return new FSRS(params || {});
};
export {
  Rating,
  createEmptyCard,
  fsrs
};
