// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/web/src/lib/constants.ts
// Responsibility:   Exposes configuration-derived limits (instruction length, password length, page sizes, usage days) under short names for components.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

import { webConfig } from "./config";

export const MAX_INSTRUCTION = webConfig.limits.maxInstructionLength;
export const MIN_PASSWORD_LENGTH = webConfig.limits.passwordMinLength;
export const USAGE_DAYS = webConfig.limits.usageDays;

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
