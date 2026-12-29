// Phron Sandboxes: they speak E2B's API, so this adapter is the e2b one (`e2bCompatible`) pointed
// at phronsandbox.com. Two sandbox classes: standard sandboxes (the default template, `base`) and VM
// sandboxes, virtual machines with their own Linux kernel, Docker, systemd and a desktop
// (`template: { phron: "computer" }`). The adapter declares its isolation as `gvisor`, the weaker of the two.
// Metadata (up to 16 KiB) and variables (up to 64 KiB) go in the create, as with E2B. The
// variables are kept only in the sandbox's memory: a restart from disk loses them, and templates
// saved from the sandbox don't carry them.
// Where Phron differs from E2B: it takes the size on create (1, 2, 4, 8 or 16 vCPUs with 2, 3 or
// 4 GiB each) and refuses a timeout under 60 s. Ports are private, so no public URLs are claimed.
// Pay as you go, no free tier: $0.001 per vCPU-hour and $0.00095 per GiB-hour of memory, billed per
// second. The disk ($0.000096 per GiB-hour, 4 GiB unless chosen) is billed apart and not counted
// here, and a VM sandbox has its own price per size (https://phron.net/pricing/devbox/), which these rates understate.
// Docs: https://phron.net/docs/sandboxes/e2b/, https://phron.net/docs/sandboxes/quotas-and-limits/,
// https://phron.net/pricing/sandboxes/

import { e2bCompatible } from "./e2b-compatible.js";

export const PHRON_DEFAULT_DOMAIN = "phronsandbox.com";

const VCPUS = [1, 2, 4, 8, 16];

/**
 * The smallest size Phron offers that holds the request. A request past the largest goes as it
 * is, so Phron refuses it and the router moves on.
 */
export function phronSize(cpu: number, memoryMiB: number): { cpuCount: number; memoryMB: number } {
  const gib = Math.ceil(memoryMiB / 1024);
  const vcpus = VCPUS.find((v) => v >= cpu && v * 4 >= gib);
  if (vcpus === undefined) return { cpuCount: cpu, memoryMB: gib * 1024 };
  return { cpuCount: vcpus, memoryMB: Math.max(gib, vcpus * 2) * 1024 };
}

export const phronProvider = e2bCompatible({
  info: {
    id: "phron",
    name: "Phron Sandboxes",
    homepage: "https://phron.net/products/sandboxes/",
    env: ["PHRON_API_KEY"],
    capabilities: ["pause", "fileList", "extendTimeout"],
    isolation: "gvisor",
    maxTimeoutSec: 365 * 24 * 3600,
    freeTier: {
      tier: { kind: "none" },
      notes: "Pay as you go, no free tier. Billed per second; the disk is billed apart from vCPU and memory.",
      source: "https://phron.net/pricing/sandboxes/",
      checked: "2026-12-28",
    },
    pricing: { vcpuSecondUsd: 0.001 / 3600, gibSecondUsd: 0.00095 / 3600, defaultCpu: 2, defaultMemoryMiB: 4096, source: "https://phron.net/pricing/sandboxes/" },
    surfaces: { rest: `https://api.${PHRON_DEFAULT_DOMAIN}`, sdk: [`e2b (npm), with E2B_DOMAIN=${PHRON_DEFAULT_DOMAIN}`, `e2b (PyPI), with E2B_DOMAIN=${PHRON_DEFAULT_DOMAIN}`] },
  },
  connection: (ctx) => {
    const domain = ctx.env["PHRON_DOMAIN"] || PHRON_DEFAULT_DOMAIN;
    // apiUrl is always set, so an E2B_API_URL meant for E2B never receives a Phron key.
    return { apiKey: ctx.env["PHRON_API_KEY"], domain, apiUrl: ctx.env["PHRON_API_URL"] || `https://api.${domain}` };
  },
  createFields: (spec) => phronSize(spec.cpu || 2, spec.memoryMiB || 4096),
  setTimeout: true,
  pause: true,
  listAlive: true,
});
