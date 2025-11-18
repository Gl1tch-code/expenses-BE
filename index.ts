import { PrismaClient } from 'generated/prisma/client';

const prisma: PrismaClient = new PrismaClient();

async function main() {
  //   await prisma.user.create({
  //     data: {
  //       name: 'Alice',
  //       email: 'alice@prisma.io',
  //       Post: {
  //         create: { title: 'Hello World' },
  //       },
  //       Profile: {
  //         create: { bio: 'I like turtles' },
  //       },
  //     },
  //   });
  const allUsers = await prisma.user.findMany();
  console.dir(allUsers, { depth: null });
  //
  //   const post = await prisma.post.update({
  //     where: { id: 1 },
  //     data: { published: true },
  //   });
  //   console.log(post);
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
