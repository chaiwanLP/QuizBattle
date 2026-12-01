import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { GameService } from './game.service';
import { RoomsController } from './rooms.controller';
import { RoomsGateway } from './rooms.gateway';
import { RoomsService } from './rooms.service';

@Module({
  imports: [AuthModule],
  controllers: [RoomsController],
  providers: [RoomsService, GameService, RoomsGateway],
})
export class RoomsModule {}
