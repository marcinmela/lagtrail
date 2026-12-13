// Texts of connection values, shared by the Connection and Overview tabs. Every enum maps to its
// own message through an exhaustive switch with literal ids (ADR 001: `i18n check` sees them).

import type { PermissionState } from '../../api';
import type { useT } from '../../i18n';
import type { Dhcp, Duplex, InterfaceKind, Lookup, ResolverScope, Section } from './types';

type T = ReturnType<typeof useT>;

export function kindText(t: T, kind: InterfaceKind): string {
  switch (kind) {
    case 'ethernet':
      return t('connection-kind-ethernet');
    case 'wifi':
      return t('connection-kind-wifi');
    case 'cellular':
      return t('connection-kind-cellular');
    case 'tunnel':
      return t('connection-kind-tunnel');
    case 'ppp':
      return t('connection-kind-ppp');
    case 'bridge':
      return t('connection-kind-bridge');
    case 'loopback':
      return t('connection-kind-loopback');
    case 'peer-to-peer':
      return t('connection-kind-peer-to-peer');
    case 'other':
      return t('connection-kind-other');
  }
}

export function duplexText(t: T, duplex: Duplex): string {
  switch (duplex) {
    case 'full':
      return t('connection-duplex-full');
    case 'half':
      return t('connection-duplex-half');
  }
}

/** "1 Gb/s", "100 Mb/s". */
export function speedText(t: T, bps: number): string {
  if (bps >= 1e9) return t('connection-speed-gbps', { value: bps / 1e9 });
  return t('connection-speed-mbps', { value: bps / 1e6 });
}

export function permissionText(t: T, state: PermissionState): string {
  switch (state) {
    case 'granted':
      return t('connection-permission-granted');
    case 'denied':
      return t('connection-permission-denied');
    case 'not-determined':
      return t('connection-permission-not-determined');
    case 'restricted':
      return t('connection-permission-restricted');
    case 'service-disabled':
      return t('connection-permission-service-disabled');
    case 'not-required':
      return t('connection-permission-not-required');
    case 'unknown':
      return t('connection-permission-unknown');
  }
}

export function scopeText(t: T, scope: ResolverScope): string {
  switch (scope) {
    case 'default':
      return t('connection-dns-scope-default');
    case 'supplemental':
      return t('connection-dns-scope-supplemental');
    case 'scoped':
      return t('connection-dns-scope-scoped');
  }
}

export function dhcpText(t: T, dhcp: Dhcp): string {
  switch (dhcp.state) {
    case 'server':
      return dhcp.address;
    case 'no_lease':
      return t('connection-dhcp-no-lease');
    case 'unknown':
      return t('connection-value-unknown');
  }
}

/** A lookup that found nothing, as text; `null` when it found a value. */
export function lookupText<V>(t: T, lookup: Lookup<V>): string | null {
  switch (lookup.lookup) {
    case 'found':
      return null;
    case 'not_found':
      return t('connection-lookup-not-found');
    case 'failed':
      return t('connection-lookup-failed');
    case 'skipped':
      return t('connection-lookup-skipped');
    case 'disabled':
      return t('connection-lookup-disabled');
  }
}

/** Why a section has no value, as text; `null` when it has one. */
export function sectionText<V>(t: T, section: Section<V>): string | null {
  switch (section.status) {
    case 'ok':
      return null;
    case 'unsupported':
      return t('connection-section-unsupported');
    case 'failed':
      return t('connection-section-failed');
  }
}

/** A section's value, or `null`. */
export function value<V>(section: Section<V>): V | null {
  return section.status === 'ok' ? section.value : null;
}
