/* GDG SRU · Separate ID Card Portal — Auth Gate (`id_studio` permission)
 * Thin wrapper over shared `/assets/shared/gdg-auth-core.js`.
 */
(function () {
  'use strict';

  const core = window.GDGAuthCore;
  const BUCKET = 'id-card-assets';
  const APP_NAME = 'GDG SRU ID Card Portal';

  const reveal = core.installHideGuard('idp-checking');
  let sb = null;

  const signer = core.createSigner(async () => { await ready; return sb; }, BUCKET);

  const ready = (async () => {
    try {
      const session = await core.initClient();
      if (!session) {
        core.showBlockedScreen({
          appName: APP_NAME,
          title: 'Sign in required',
          message: 'The GDG SRU ID Card Portal is private. Sign in through Mission Control first.',
          ctaLabel: 'Sign in via Mission Control',
          hideClass: 'idp-checking'
        });
        throw new Error('UNAUTHENTICATED');
      }
      sb = session.client;

      const access = await core.verifyAccess(sb, session.user);
      if (!access.allowed) {
        core.showBlockedScreen({
          appName: APP_NAME,
          title: 'Access restricted',
          message: 'Your account is not authorized for the ID Card Portal. Ask a chapter Owner to grant access in Mission Control → Access & Roles.',
          hideClass: 'idp-checking'
        });
        throw new Error('FORBIDDEN');
      }
      if (!access.can('id_studio')) {
        core.showBlockedScreen({
          appName: APP_NAME,
          title: 'ID Card Portal locked',
          message: 'Enable the <b>ID Card Portal</b> checkbox for your account under <b>Mission Control → Access &amp; Roles</b>.',
          trustedHtml: true,
          hideClass: 'idp-checking'
        });
        throw new Error('NO_ID_STUDIO_PERM');
      }
      api.user = {
        email: access.email,
        name: access.displayName,
        isOwner: access.isOwner
      };
      reveal();
      return api.user;
    } catch (err) {
      if (!['UNAUTHENTICATED', 'FORBIDDEN', 'NO_ID_STUDIO_PERM'].includes(err?.message)) {
        core.showBlockedScreen({
          appName: APP_NAME,
          title: 'Could not verify access',
          message: String(err?.message || 'Please reopen from Mission Control.'),
          ctaLabel: 'Sign in via Mission Control',
          hideClass: 'idp-checking'
        });
      }
      throw err;
    }
  })();
  ready.catch(() => {});

  const api = {
    bucket: BUCKET,
    ready,
    user: null,
    getClient: () => sb,
    signMany: signer.signMany,
    signUrl: signer.signUrl,
    logAction: async (action, record) => { await ready; return core.logAudit(sb, 'id_cards', action, record); }
  };

  window.GDGIdPortal = api;
})();
