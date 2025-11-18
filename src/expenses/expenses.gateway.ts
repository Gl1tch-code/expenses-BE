import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Injectable } from '@nestjs/common';

@WebSocketGateway({
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
})
@Injectable()
export class ExpensesGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer() server: Server;

  handleConnection(client: Socket) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    console.log(`Socket.io Client connected: ${client.id}`);
    this.broadcastOnlineUsersCount();
  }

  handleDisconnect(client: Socket) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    console.log(`Socket.io Client disconnected: ${client.id}`);
    this.broadcastOnlineUsersCount();
  }

  private async broadcastOnlineUsersCount() {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    const sockets = await this.server.fetchSockets();
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    const count = sockets.length;

    console.log(`Total Online Connections: ${count}`);

    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    this.server.emit('onlineUsersCount', { count });
  }

  emitNewExpenseEvent(expense: any, username: string) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    this.server.emit('newExpense', {
      // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
      expenseId: expense.id,
      // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
      userId: expense.userId,
      // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
      message: `New expense with id: ${expense.id} was created by user ${username}.`,
    });
  }

  emitExpenseDeletedEvent(expenseId: string, username: string) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    this.server.emit('expenseDeleted', {
      expenseId: expenseId,
      message: `Expense ${expenseId} was deleted by user ${username}.`,
    });
  }

  emitExpenseUpdatedEvent(expense: any, username: string) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    this.server.emit('expenseUpdated', {
      // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
      expenseId: expense.id,
      // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
      message: `Expense ${expense.id} was updated by user ${username}.`,
    });
  }
}
