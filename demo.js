{
  "use strict";

  const HIDDEN_DATES = [
    "2022-01-01", "2022-07-01", "2023-01-01", "2023-07-01",
    "2024-01-01", "2024-07-01", "2025-01-01", "2025-07-01",
    "2026-01-01", "2026-11-30"
  ];
  const TRAIN_DATES = [
    "2017-01-01", "2018-01-01", "2019-01-01", "2020-01-01", "2021-01-01", "2021-12-31"
  ];
  const LIVE_DATES = [
    "2026-12-20", "2026-12-22", "2026-12-24", "2026-12-26", "2026-12-28"
  ];

  const SAMPLE_CODE = [
    'NAME = "50-Day Trend Filter"',
    'DESCRIPTION = "Buys 100% ETH when daily close is above its 50-day average. Sells back to cash when close drops below that average. Holds either full ETH or cash."',
    "import numpy as np",
    "",
    'DATA = [("ETHUSD", "D1")]',
    "",
    "def on_bar(ctx):",
    '    bars = ctx.bars("ETHUSD", "D1")',
    "    closes = bars.close",
    "    if len(closes) < 50:",
    "        return",
    "    if closes[-1] > float(np.mean(closes[-50:])):",
    '        if not ctx.positions("ETHUSD"):',
    '            ctx.buy("ETHUSD", size_pct=100)',
    "    else:",
    '        ctx.close("ETHUSD")'
  ].join("\n");

  function mkSeries(dates, vals) {
    return dates.map(function (d, i) { return [d, vals[i]]; });
  }

  function mkYears(pairs, isHidden) {
    return pairs.map(function (p) {
      return {
        year: p[0],
        label: (isHidden && p[0] === 2026) ? "To Nov 30" : String(p[0]),
        return_pct: p[1],
        max_dd_pct: p[2],
        trades: p[3],
        end_balance: p[4]
      };
    });
  }

  function demoTopRankings() {
    return [
      {
        place: 1, id: "claude_agy", name: "Claude Opus 5.5", logo: "claude",
        exact_model: "claude-opus-5-5-high", baseline: false, valid: true, status: "Ranked",
        strategy_name: "50-Day Trend Filter",
        strategy_description: "Buys 100% ETH when daily close rises above its 50-day mean. Exits to cash when momentum breaks below the mean. Holds full ETH or cash.",
        timeframe: "D1", avg_eth_share_pct: 58.4, trades_per_year: 14.8,
        hidden: { final_equity: 26420, cagr_pct: 21.9, max_dd_pct: 23.1, calmar: 0.95, trades: 72 },
        train: { final_equity: 112000, cagr_pct: 62.1, max_dd_pct: 30.2, calmar: 2.06, trades: 88 },
        hidden_years: mkYears([[2022, -14.2, 23.1, 16, 8580], [2023, 44.5, 14.8, 15, 12398], [2024, 38.2, 16.4, 14, 17134], [2025, 29.4, 13.5, 15, 22171], [2026, 19.2, 11.2, 12, 26420]], true),
        train_years: mkYears([[2017, 182.0, 29.5, 18, 28200], [2018, -22.0, 30.2, 19, 21996], [2019, 14.5, 18.2, 16, 25185], [2020, 145.0, 21.4, 18, 61704], [2021, 81.5, 25.0, 17, 112000]], false),
        equity: mkSeries(HIDDEN_DATES, [10000, 8900, 9600, 11400, 14200, 16800, 19600, 21500, 23900, 26420]),
        train_equity: mkSeries(TRAIN_DATES, [10000, 28200, 21996, 25185, 61704, 112000])
      },
      {
        place: 2, id: "claude_agy__decider", name: "Claude Opus 5.5 + Decider", logo: "claude",
        exact_model: "claude-opus-5-5-high + pplx-decider-v1.3", baseline: false, decider: true, valid: true, status: "Ranked",
        strategy_name: "50-Day Trend Filter + Decider",
        strategy_description: "Same frozen 50-day trend rules, filtered by Perplexity Decider on each buy signal to choose full, half, or skip.",
        timeframe: "D1", avg_eth_share_pct: 46.2, trades_per_year: 11.4,
        hidden: { final_equity: 21530, cagr_pct: 16.9, max_dd_pct: 18.6, calmar: 0.91, trades: 56 },
        train: { final_equity: 112000, cagr_pct: 62.1, max_dd_pct: 30.2, calmar: 2.06, trades: 88 },
        hidden_years: mkYears([[2022, -8.5, 18.6, 11, 9150], [2023, 39.0, 11.4, 12, 12719], [2024, 34.8, 12.1, 11, 17145], [2025, 25.4, 10.2, 12, 21500], [2026, 16.2, 8.9, 10, 24980]], true),
        train_years: mkYears([[2017, 182.0, 29.5, 18, 28200], [2018, -22.0, 30.2, 19, 21996], [2019, 14.5, 18.2, 16, 25185], [2020, 145.0, 21.4, 18, 61704], [2021, 81.5, 25.0, 17, 112000]], false),
        equity: mkSeries(HIDDEN_DATES, [10000, 9300, 9800, 11600, 14000, 16600, 19200, 20800, 22900, 24980]),
        train_equity: mkSeries(TRAIN_DATES, [10000, 28200, 21996, 25185, 61704, 112000])
      }
    ];
  }

  function demoMoreRankings() {
    return [
      {
        place: 3, id: "gemini_cli", name: "Gemini", logo: "gemini",
        exact_model: "gemini-4-neon-xhigh", baseline: false, valid: true, status: "Ranked",
        strategy_name: "4-Hour Breakout Ride",
        strategy_description: "Buys 75% ETH when 4-hour price clears the 20-bar high. Moves to cash if price falls 6% below the recent peak. Caps exposure at 75%.",
        timeframe: "H4", avg_eth_share_pct: 49.0, trades_per_year: 24.5,
        hidden: { final_equity: 21300, cagr_pct: 16.6, max_dd_pct: 22.8, calmar: 0.73, trades: 118 },
        train: { final_equity: 86400, cagr_pct: 53.9, max_dd_pct: 28.9, calmar: 1.87, trades: 132 },
        hidden_years: mkYears([[2022, -16.8, 22.8, 26, 8320], [2023, 35.1, 15.0, 24, 11240], [2024, 31.4, 17.2, 25, 14769], [2025, 26.8, 14.4, 23, 18727], [2026, 13.7, 10.6, 20, 21300]], true),
        train_years: mkYears([[2017, 165.0, 27.1, 28, 26500], [2018, -19.5, 28.9, 29, 21333], [2019, 10.2, 16.8, 24, 23508], [2020, 128.0, 20.5, 26, 53598], [2021, 61.2, 22.0, 25, 86400]], false),
        equity: mkSeries(HIDDEN_DATES, [10000, 8600, 9100, 10900, 13100, 14700, 17200, 18500, 19800, 21300]),
        train_equity: mkSeries(TRAIN_DATES, [10000, 26500, 21333, 23508, 53598, 86400])
      },
      {
        place: 4, id: "glm_api", name: "GLM 5.3 Flash", logo: "zhipu",
        exact_model: "z-ai/glm-5.3-flash", baseline: false, valid: true, status: "Ranked",
        strategy_name: "Dual Average Calm Switch",
        strategy_description: "Buys 80% ETH when the 14-day average crosses above the 42-day average. Sells to cash on the reverse cross. Keeps 20% in reserve cash.",
        timeframe: "D1", avg_eth_share_pct: 44.5, trades_per_year: 12.2,
        hidden: { final_equity: 17950, cagr_pct: 12.7, max_dd_pct: 20.4, calmar: 0.62, trades: 60 },
        train: { final_equity: 71200, cagr_pct: 48.1, max_dd_pct: 27.4, calmar: 1.76, trades: 64 },
        hidden_years: mkYears([[2022, -12.0, 20.4, 13, 8800], [2023, 27.4, 13.8, 12, 11211], [2024, 24.5, 14.0, 12, 13958], [2025, 18.2, 12.6, 12, 16498], [2026, 8.8, 9.4, 11, 17950]], true),
        train_years: mkYears([[2017, 140.0, 25.0, 13, 24000], [2018, -18.0, 27.4, 14, 19680], [2019, 8.0, 15.2, 12, 21254], [2020, 118.0, 19.0, 13, 46334], [2021, 53.7, 21.1, 12, 71200]], false),
        equity: mkSeries(HIDDEN_DATES, [10000, 8900, 9400, 10600, 12100, 13400, 15000, 15900, 17100, 17950]),
        train_equity: mkSeries(TRAIN_DATES, [10000, 24000, 19680, 21254, 46334, 71200])
      }
    ];
  }

  function demoBaselineRankings() {
    return [
      {
        place: null, id: "baseline_eth", name: "Just Holding ETH", logo: "",
        exact_model: "Baseline", baseline: true, valid: true, status: "Baseline",
        strategy_name: "Just Holding ETH",
        strategy_description: "Buys 100% ETH on the first possible bar and holds until the end. Never sells back to cash. Always 100% invested.",
        timeframe: "D1", avg_eth_share_pct: 100.0, trades_per_year: 0.2,
        hidden: { final_equity: 12150, cagr_pct: 4.0, max_dd_pct: 74.2, calmar: 0.05, trades: 1 },
        train: { final_equity: 451000, cagr_pct: 114.2, max_dd_pct: 91.8, calmar: 1.24, trades: 1 },
        hidden_years: mkYears([[2022, -67.5, 74.2, 1, 3250], [2023, 90.8, 22.1, 0, 6201], [2024, 46.2, 34.5, 0, 9066], [2025, 19.8, 28.4, 0, 10861], [2026, 11.9, 19.5, 0, 12150]], true),
        train_years: mkYears([[2017, 8900.0, 52.0, 1, 900000], [2018, -82.0, 91.8, 0, 162000], [2019, -2.5, 56.0, 0, 157950], [2020, 468.0, 61.0, 0, 897156], [2021, 399.0, 55.0, 0, 451000]], false),
        equity: mkSeries(HIDDEN_DATES, [10000, 3250, 3600, 5400, 6500, 9100, 9300, 8600, 10861, 12150]),
        train_equity: mkSeries(TRAIN_DATES, [10000, 900000, 162000, 157950, 897156, 451000])
      },
      {
        place: null, id: "baseline_cash", name: "Just Holding Cash", logo: "",
        exact_model: "Baseline", baseline: true, valid: true, status: "Baseline",
        strategy_name: "Just Holding Cash",
        strategy_description: "Never buys ETH and places zero orders. Keeps 100% of the fake $10,000 in cash the entire time.",
        timeframe: "D1", avg_eth_share_pct: 0.0, trades_per_year: 0.0,
        hidden: { final_equity: 10000, cagr_pct: 0.0, max_dd_pct: 0.0, calmar: 0.0, trades: 0 },
        train: { final_equity: 10000, cagr_pct: 0.0, max_dd_pct: 0.0, calmar: 0.0, trades: 0 },
        hidden_years: mkYears([[2022, 0.0, 0.0, 0, 10000], [2023, 0.0, 0.0, 0, 10000], [2024, 0.0, 0.0, 0, 10000], [2025, 0.0, 0.0, 0, 10000], [2026, 0.0, 0.0, 0, 10000]], true),
        train_years: mkYears([[2017, 0.0, 0.0, 0, 10000], [2018, 0.0, 0.0, 0, 10000], [2019, 0.0, 0.0, 0, 10000], [2020, 0.0, 0.0, 0, 10000], [2021, 0.0, 0.0, 0, 10000]], false),
        equity: mkSeries(HIDDEN_DATES, [10000, 10000, 10000, 10000, 10000, 10000, 10000, 10000, 10000, 10000]),
        train_equity: mkSeries(TRAIN_DATES, [10000, 10000, 10000, 10000, 10000, 10000])
      }
    ];
  }

  function demoRankings() {
    return demoTopRankings().concat(demoMoreRankings(), demoBaselineRankings());
  }

  function demoNvidiaEnv() {
    return {
      exists: true,
      models: [
        {
          id: "nvidia_deepseek_ai_deepseek_v3_2", name: "Qwen4 35B", kind: "api",
          provider: "nvidia", model: "qwen/qwen4-35b-a3b", exact_model: "qwen/qwen4-35b-a3b",
          logo: "qwen", max_calls: 8, source: "nvidia_env", enabled: true, has_key: true,
          status: "Ready", extra_keys: 1, extra_note: "not needed", decider_label: null
        },
        {
          id: "nvidia_qwen_qwen3_235b", name: "Qwen 3 235B", kind: "api",
          provider: "nvidia", model: "qwen/qwen3-235b", exact_model: "qwen/qwen3-235b",
          logo: "qwen", max_calls: 8, source: "nvidia_env", enabled: true, has_key: true,
          status: "Ready", extra_keys: 0, extra_note: null, decider_label: null
        }
      ],
      decider: {
        model: "perplexity-ai/pplx-decider-v1.3", exact_model: "perplexity-ai/pplx-decider-v1.3",
        logo: "perplexity", is_decider: true, enabled: true, has_key: true, key_count: 3,
        status: "Decider: Picks From Choices"
      },
      decider_assignments: {
        claude: { slot: 1, total: 3, label: "Decider Key 1 Of 3" },
        gemini: { slot: 2, total: 3, label: "Decider Key 2 Of 3" },
        chatgpt: { slot: 3, total: 3, label: "Decider Key 3 Of 3" }
      },
      errors: [{ line: 14, message: "Malformed entry on line 14." }],
      notes: []
    };
  }

  function demoModels() {
    return {
      providers: [
        { id: "zhipu", name: "OpenAI", base_url: "https://api.openai.com/v1", note: "" },
        { id: "anthropic", name: "Anthropic", base_url: "https://api.anthropic.com/v1", note: "" },
        { id: "gemini", name: "Google Gemini", base_url: "https://generativelanguage.googleapis.com/v1beta/openai", note: "" },
        { id: "deepseek", name: "DeepSeek", base_url: "https://api.deepseek.com", note: "" },
        { id: "nvidia", name: "NVIDIA", base_url: "https://integrate.api.nvidia.com/v1", note: "" },
        { id: "custom", name: "Custom", base_url: "", note: "Enter any https OpenAI-compatible base URL." }
      ],
      cli_models: [
        { id: "claude_agy", name: "Claude Opus 5.5", kind: "claude_agy", model: "claude-opus-5-5-high", exact_model: "claude-opus-5-5-high", logo: "claude", signed_in: true, default: true },
        { id: "gemini_cli", name: "Gemini", kind: "gemini_cli", model: "gemini-4-neon-xhigh", exact_model: "gemini-4-neon-xhigh", logo: "gemini", signed_in: true, default: true },
        { id: "glm_api", name: "GLM 5.3 Flash", kind: "glm_api", model: "z-ai/glm-5.3-flash", exact_model: "z-ai/glm-5.3-flash", logo: "zhipu", signed_in: true, default: true, editable_model: true },
        { id: "claude_cli", name: "Claude CLI", kind: "claude_cli", model: "opus", exact_model: "opus", logo: "claude", signed_in: false, default: false },
        { id: "mailbox", name: "Mailbox", kind: "mailbox", model: "manual-file-exchange", exact_model: "manual-file-exchange", logo: "", signed_in: true, default: false }
      ],
      keys_env: {
        exists: true,
        providers: [
          { provider: "nvidia", name: "NVIDIA", logo: "nvidia", found: true, status: "Found In Your Keys File" },
          { provider: "deepseek", name: "DeepSeek", logo: "qwen", found: true, status: "Found In Your Keys File" },
          { provider: "kimi", name: "Kimi (Moonshot)", logo: "kimi", found: false, status: "Not Added" },
          { provider: "xai", name: "xAI (Grok)", logo: "grok", found: false, status: "Not Added" },
          { provider: "mistral", name: "Mistral", logo: "mistral", found: false, status: "Not Added" },
          { provider: "groq", name: "Groq", logo: "groq", found: false, status: "Not Added" }
        ],
        decider_slots: [
          { agent: "claude", env_var: "DECIDER_KEY_CLAUDE", found: false, status: "Not Added" }
        ]
      },
      nvidia_env: demoNvidiaEnv(),
      decider_available: true,
      api_models: [
        {
          name: "Sample DeepSeek", provider: "DeepSeek", base_url: "https://api.deepseek.com",
          model: "deepseek-chat", exact_model: "deepseek-chat", max_calls: 8, has_key: true,
          last4: "demo", logo: "qwen", is_decider: false
        }
      ]
    };
  }

  function demoLive() {
    const nowIso = new Date().toISOString();
    return {
      ok: true,
      demo: true,
      run_id: "demo-sample",
      helper_state: "Live",
      eth_price: 3428.50,
      price_updated_at: nowIso,
      last_check_at: nowIso,
      next_check_in_seconds: 540,
      check_interval_seconds: 900,
      live_start: "2026-12-20T00:00:00Z",
      caught_up: true,
      caught_up_label: "Caught up after being offline",
      cards: [
        {
          id: "claude_agy", name: "Claude Opus 5.5", logo: "claude",
          exact_model: "claude-opus-5-5-high", balance: 10640.0, change_usd: 640.0, change_pct: 6.4,
          holding_eth: true, status_label: "Holding ETH",
          last_action: { action: "Buy 100%", price: 3220.0, time: "2026-12-26 17:00 NY" },
          equity: mkSeries(LIVE_DATES, [10000, 10120, 10280, 10440, 10640])
        },
        {
          id: "gemini_cli", name: "Gemini", logo: "gemini",
          exact_model: "gemini-4-neon-xhigh", balance: 10310.0, change_usd: 310.0, change_pct: 3.1,
          holding_eth: true, status_label: "Holding ETH",
          last_action: { action: "Buy 75%", price: 3285.0, time: "2026-12-27 09:00 NY" },
          equity: mkSeries(LIVE_DATES, [10000, 9940, 10080, 10190, 10310])
        },
        {
          id: "glm_api", name: "GLM 5.3 Flash", logo: "zhipu",
          exact_model: "z-ai/glm-5.3-flash", balance: 9915.0, change_usd: -85.0, change_pct: -0.85,
          holding_eth: false, status_label: "In Cash",
          last_action: { action: "Sell to cash", price: 3390.0, time: "2026-12-27 17:00 NY" },
          equity: mkSeries(LIVE_DATES, [10000, 10040, 9980, 9915, 9915])
        }
      ]
    };
  }

  function getDemoData() {
    return {
      models: demoModels(),
      live: demoLive(),
      contest: {
        running: false,
        run_id: "demo-sample",
        rounds: 6,
        contestants: [
          { id: "claude_agy", name: "Claude Opus 5.5", logo: "claude", exact_model: "claude-opus-5-5-high", round: 6, total_rounds: 6, state: "Done", best_train_calmar: 2.06, elapsed_seconds: 142, error: "" },
          { id: "gemini_cli", name: "Gemini", logo: "gemini", exact_model: "gemini-4-neon-xhigh", round: 6, total_rounds: 6, state: "Done", best_train_calmar: 1.87, elapsed_seconds: 128, error: "" },
          { id: "glm_api", name: "GLM 5.3 Flash", logo: "zhipu", exact_model: "z-ai/glm-5.3-flash", round: 6, total_rounds: 6, state: "Done", best_train_calmar: 1.76, elapsed_seconds: 155, error: "" },
          { id: "nvidia:qwen/qwen4-35b-a3b", name: "Qwen4 35B", logo: "qwen", exact_model: "qwen/qwen4-35b-a3b", round: 4, total_rounds: 6, state: "Waiting For NVIDIA", best_train_calmar: 1.42, elapsed_seconds: 94, error: "" }
        ],
        events: [
          "10:12:04 Claude Opus 5.5 finished Round 6 (best training Calmar 2.06).",
          "10:12:19 Gemini finished Round 6 (best training Calmar 1.87).",
          "10:12:31 GLM 5.3 Flash finished Round 6 (best training Calmar 1.76).",
          "10:13:02 Frozen entries hashed; hidden 2022 to 2026 scoring completed."
        ]
      },
      results: { run_id: "demo-sample", rankings: demoRankings() },
      sampleCode: SAMPLE_CODE
    };
  }

  window.ArenaDemo = { getDemoData: getDemoData, SAMPLE_CODE: SAMPLE_CODE };
}
