import { Router } from 'express';
import { masterDataController } from '../controllers/masterDataController.js';
import { asyncHandler } from '../lib/asyncHandler.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { requireRole } from '../middleware/requireRole.js';
import { validate } from '../middleware/validate.js';
import * as assetTypesService from '../services/assetTypesService.js';
import * as assetsService from '../services/assetsService.js';
import * as blocksService from '../services/blocksService.js';
import * as departmentsService from '../services/departmentsService.js';
import * as roomsService from '../services/roomsService.js';
import * as usersService from '../services/usersService.js';
import * as assetTypes from '../validators/assetTypes.js';
import * as assets from '../validators/assets.js';
import * as blocks from '../validators/blocks.js';
import { idParamsSchema } from '../validators/common.js';
import * as departments from '../validators/departments.js';
import * as rooms from '../validators/rooms.js';
import * as users from '../validators/users.js';

// SDLC §15 "Admin master data": Admin only; list, create, update (deactivate is an update).
// Login is checked before the role, and both before any input is read.
// Exception: the asset list is also open to technicians, read-only (decision 0008).
const adminOnly = [asyncHandler(requireAuth), requireRole('ADMIN')];
const staff = [asyncHandler(requireAuth), requireRole('ADMIN', 'TECHNICIAN')];

function masterDataRouter({
  service,
  listQuery,
  createSchema,
  updateSchema,
  listAccess = adminOnly,
}) {
  const controller = masterDataController(service);
  const router = Router();
  router.get('/', listAccess, validate(listQuery, 'query'), asyncHandler(controller.list));
  router.post('/', adminOnly, validate(createSchema), asyncHandler(controller.create));
  router.patch(
    '/:id',
    adminOnly,
    validate(idParamsSchema, 'params'),
    validate(updateSchema),
    asyncHandler(controller.update),
  );
  return { router, controller };
}

const router = Router();

router.use(
  '/departments',
  masterDataRouter({
    service: departmentsService,
    listQuery: departments.listDepartmentsQuery,
    createSchema: departments.createDepartmentSchema,
    updateSchema: departments.updateDepartmentSchema,
  }).router,
);

router.use(
  '/asset-types',
  masterDataRouter({
    service: assetTypesService,
    listQuery: assetTypes.listAssetTypesQuery,
    createSchema: assetTypes.createAssetTypeSchema,
    updateSchema: assetTypes.updateAssetTypeSchema,
  }).router,
);

router.use(
  '/blocks',
  masterDataRouter({
    service: blocksService,
    listQuery: blocks.listBlocksQuery,
    createSchema: blocks.createBlockSchema,
    updateSchema: blocks.updateBlockSchema,
  }).router,
);

router.use(
  '/rooms',
  masterDataRouter({
    service: roomsService,
    listQuery: rooms.listRoomsQuery,
    createSchema: rooms.createRoomSchema,
    updateSchema: rooms.updateRoomSchema,
  }).router,
);

// GET /api/assets/:id (SDLC §15) and GET /api/assets (decision 0008, SDLC §17 #11 "Tech
// read-only") are also open to technicians. Creating and changing assets stays Admin only.
const assetsRoutes = masterDataRouter({
  service: assetsService,
  listAccess: staff,
  listQuery: assets.listAssetsQuery,
  createSchema: assets.createAssetSchema,
  updateSchema: assets.updateAssetSchema,
});
assetsRoutes.router.get(
  '/:id',
  staff,
  validate(idParamsSchema, 'params'),
  asyncHandler(assetsRoutes.controller.get),
);
router.use('/assets', assetsRoutes.router);

router.use(
  '/users',
  masterDataRouter({
    service: usersService,
    listQuery: users.listUsersQuery,
    createSchema: users.createUserSchema,
    updateSchema: users.updateUserSchema,
  }).router,
);

export default router;
