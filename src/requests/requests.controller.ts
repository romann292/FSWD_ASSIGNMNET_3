import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  Query,
  UseGuards,
  ParseIntPipe,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { RequestsService } from './requests.service';
import {
  CreateRequestDto,
  UpdateRequestDto,
  AssignRequestDto,
  ResolveRequestDto,
  ReopenRequestDto,
  FeedbackDto,
  QueryRequestsDto,
} from './dto/request.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { User, UserRole } from '../common/enums';

@Controller('requests')
@UseGuards(JwtAuthGuard, RolesGuard)
export class RequestsController {
  constructor(private readonly requestsService: RequestsService) {}

  // 1. Create a request (Requester only) -> 201 Created
  @Post()
  @Roles(UserRole.REQUESTER)
  @HttpCode(HttpStatus.CREATED)
  async create(@CurrentUser() user: User, @Body() dto: CreateRequestDto) {
    return this.requestsService.create(user, dto);
  }

  // 2. Filtered list (Scoped access) -> 200 OK
  @Get()
  async findAll(@CurrentUser() user: User, @Query() query: QueryRequestsDto) {
    return this.requestsService.findAll(user, query);
  }

  // 3. Details (Scoped access) -> 200 OK
  @Get(':id')
  async findOne(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: User,
  ) {
    return this.requestsService.findOne(id, user);
  }

  // 4. Edit own OPEN request (Requester only) -> 200 OK
  @Patch(':id')
  @Roles(UserRole.REQUESTER)
  async update(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: User,
    @Body() dto: UpdateRequestDto,
  ) {
    return this.requestsService.update(id, user, dto);
  }

  // 5. Cancel own OPEN request (Requester only) -> 200 OK
  @Post(':id/cancel')
  @Roles(UserRole.REQUESTER)
  @HttpCode(HttpStatus.OK)
  async cancel(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: User,
  ) {
    return this.requestsService.cancel(id, user);
  }

  // 6. Assign technician (Dispatcher only) -> 200 OK
  @Post(':id/assign')
  @Roles(UserRole.DISPATCHER)
  @HttpCode(HttpStatus.OK)
  async assign(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: User,
    @Body() dto: AssignRequestDto,
  ) {
    return this.requestsService.assign(id, user, dto);
  }

  // 7. Start assigned work (Technician only) -> 200 OK
  @Post(':id/start')
  @Roles(UserRole.TECHNICIAN)
  @HttpCode(HttpStatus.OK)
  async start(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: User,
  ) {
    return this.requestsService.start(id, user);
  }

  // 8. Resolve work (Technician only) -> 200 OK
  @Post(':id/resolve')
  @Roles(UserRole.TECHNICIAN)
  @HttpCode(HttpStatus.OK)
  async resolve(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: User,
    @Body() dto: ResolveRequestDto,
  ) {
    return this.requestsService.resolve(id, user, dto);
  }

  // 9. Close own resolved request (Requester only) -> 200 OK
  @Post(':id/close')
  @Roles(UserRole.REQUESTER)
  @HttpCode(HttpStatus.OK)
  async close(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: User,
  ) {
    return this.requestsService.close(id, user);
  }

  // 10. Reopen own resolved request (Requester only) -> 200 OK
  @Post(':id/reopen')
  @Roles(UserRole.REQUESTER)
  @HttpCode(HttpStatus.OK)
  async reopen(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: User,
    @Body() dto: ReopenRequestDto,
  ) {
    return this.requestsService.reopen(id, user, dto);
  }

  // 11. Submit feedback (Requester only) -> 201 Created
  @Post(':id/feedback')
  @Roles(UserRole.REQUESTER)
  @HttpCode(HttpStatus.CREATED)
  async feedback(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: User,
    @Body() dto: FeedbackDto,
  ) {
    return this.requestsService.submitFeedback(id, user, dto);
  }
}
